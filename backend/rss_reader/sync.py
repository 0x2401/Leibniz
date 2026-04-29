"""Fetch remote feeds, parse entries, and persist items."""

from __future__ import annotations

import re
import sqlite3
from collections.abc import Mapping
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, TypedDict

import feedparser
import httpx

from .config import (
    FEED_FETCH_HEADERS,
    FETCH_TIMEOUT,
    ITEM_SUMMARY_MAX,
    LAST_ERROR_MAX_LEN,
    SYNC_MAX_WORKERS,
)
from .database import get_db_connection
from .util import utc_now_iso


class SyncFailure(TypedDict):
    feed_id: int
    url: str
    error: str


def _truncate_error_message(message: str) -> str:
    if len(message) <= LAST_ERROR_MAX_LEN:
        return message
    return message[: LAST_ERROR_MAX_LEN - 1] + "…"


def _format_sync_exception(exc: BaseException) -> str:
    if isinstance(exc, httpx.HTTPStatusError):
        r = exc.response
        phrase = getattr(r, "reason_phrase", "") or ""
        return _truncate_error_message(f"HTTP {r.status_code} {phrase}".strip())
    text = str(exc).strip()
    if not text:
        text = type(exc).__name__
    return _truncate_error_message(text)


def _published_iso(entry: Mapping[str, Any]) -> str | None:
    for attr in ("published_parsed", "updated_parsed"):
        t = entry.get(attr)
        if t:
            try:
                return datetime(*t[:6], tzinfo=timezone.utc).isoformat()
            except (TypeError, ValueError):
                continue
    return None


def _entry_key(entry: Mapping[str, Any]) -> str | None:
    raw = (str(entry.get("id") or entry.get("link") or "")).strip()
    return raw or None


def _entry_summary_html(entry: Mapping[str, Any]) -> str:
    chunks: list[str] = []
    for key in ("summary", "description"):
        val = entry.get(key)
        if isinstance(val, str) and val.strip():
            chunks.append(val.strip())
    content = entry.get("content")
    if isinstance(content, list):
        for block in content:
            if isinstance(block, dict):
                val = block.get("value")
                if isinstance(val, str) and val.strip():
                    chunks.append(val.strip())
    if not chunks:
        return ""
    return max(chunks, key=len)


_COMMENT_TITLE_START = re.compile(r"^\s*comment\s+on\b", re.I)


def _is_comment_entry(entry: Mapping[str, Any]) -> bool:
    title = str(entry.get("title") or "").strip()
    if _COMMENT_TITLE_START.match(title):
        return True
    link = str(entry.get("link") or "").lower()
    if "#comment-" in link or "replytocom=" in link:
        return True
    ident = str(entry.get("id") or "").lower()
    if "#comment-" in ident:
        return True
    if entry.get("thr_in-reply-to"):
        return True
    return False


def _collect_item_rows(
    feed_id: int,
    parsed: Any,
    now: str,
) -> list[tuple[int, str, str, str, str, str | None, str]]:
    rows: list[tuple[int, str, str, str, str, str | None, str]] = []
    for entry in parsed.entries:
        if not isinstance(entry, Mapping):
            continue
        emap: Mapping[str, Any] = entry
        if _is_comment_entry(emap):
            continue
        key = _entry_key(emap)
        if not key:
            continue
        link = str(emap.get("link") or "").strip() or key
        title = emap.get("title") or "(no title)"
        summary = _entry_summary_html(emap)
        if len(summary) > ITEM_SUMMARY_MAX:
            summary = summary[:ITEM_SUMMARY_MAX] + "…"
        published = _published_iso(emap)
        rows.append((feed_id, key, title, link, summary, published, now))
    return rows


@dataclass(frozen=True)
class FetchOutcome:
    feed_id: int
    url: str
    status_code: int
    body: bytes | None
    error: str | None
    response_etag: str | None
    response_last_modified: str | None


def _fetch_feed_http(row: sqlite3.Row) -> FetchOutcome:
    feed_id = row["id"]
    url = row["url"]
    stored_etag = row["etag"]
    stored_lm = row["last_modified"]
    headers = dict(FEED_FETCH_HEADERS)
    if stored_etag:
        headers["If-None-Match"] = stored_etag
    if stored_lm:
        headers["If-Modified-Since"] = stored_lm
    try:
        with httpx.Client(timeout=FETCH_TIMEOUT, follow_redirects=True) as client:
            response = client.get(url, headers=headers)
    except Exception as exc:
        return FetchOutcome(
            feed_id=feed_id,
            url=url,
            status_code=0,
            body=None,
            error=_format_sync_exception(exc),
            response_etag=None,
            response_last_modified=None,
        )

    etag = response.headers.get("etag")
    last_mod = response.headers.get("last-modified")
    if response.status_code == 304:
        return FetchOutcome(
            feed_id=feed_id,
            url=url,
            status_code=304,
            body=None,
            error=None,
            response_etag=etag or stored_etag,
            response_last_modified=last_mod or stored_lm,
        )
    try:
        response.raise_for_status()
    except Exception as exc:
        return FetchOutcome(
            feed_id=feed_id,
            url=url,
            status_code=response.status_code,
            body=None,
            error=_format_sync_exception(exc),
            response_etag=None,
            response_last_modified=None,
        )

    return FetchOutcome(
        feed_id=feed_id,
        url=url,
        status_code=response.status_code,
        body=response.content,
        error=None,
        response_etag=etag,
        response_last_modified=last_mod,
    )


def _merge_feed_fetch(
    conn: sqlite3.Connection,
    feed_row: sqlite3.Row,
    outcome: FetchOutcome,
) -> str | None:
    feed_id = feed_row["id"]
    now = utc_now_iso()
    if outcome.error:
        conn.execute(
            "UPDATE feeds SET last_sync_at = ?, last_error = ? WHERE id = ?",
            (now, outcome.error, feed_id),
        )
        return outcome.error

    if outcome.status_code == 304:
        conn.execute(
            """
            UPDATE feeds SET last_sync_at = ?, last_error = NULL,
            etag = COALESCE(?, etag), last_modified = COALESCE(?, last_modified)
            WHERE id = ?
            """,
            (
                now,
                outcome.response_etag,
                outcome.response_last_modified,
                feed_id,
            ),
        )
        return None

    assert outcome.body is not None
    parsed = feedparser.parse(outcome.body)
    new_title = parsed.feed.get("title")
    if feed_row["user_renamed"]:
        conn.execute(
            """
            UPDATE feeds SET last_sync_at = ?, last_error = NULL,
            etag = ?, last_modified = ? WHERE id = ?
            """,
            (
                now,
                outcome.response_etag,
                outcome.response_last_modified,
                feed_id,
            ),
        )
    else:
        conn.execute(
            """
            UPDATE feeds SET title = COALESCE(?, title), last_sync_at = ?,
            last_error = NULL, etag = ?, last_modified = ? WHERE id = ?
            """,
            (
                new_title,
                now,
                outcome.response_etag,
                outcome.response_last_modified,
                feed_id,
            ),
        )

    item_rows = _collect_item_rows(feed_id, parsed, now)
    if item_rows:
        conn.executemany(
            """
            INSERT OR IGNORE INTO items
            (feed_id, item_key, title, link, summary, published_at, fetched_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            item_rows,
        )
    return None


def sync_feed(conn: sqlite3.Connection, feed_row: sqlite3.Row) -> str | None:
    outcome = _fetch_feed_http(feed_row)
    return _merge_feed_fetch(conn, feed_row, outcome)


def sync_all() -> list[SyncFailure]:
    conn = get_db_connection()
    try:
        rows = conn.execute(
            "SELECT id, url, title, user_renamed, etag, last_modified FROM feeds"
        ).fetchall()
        if not rows:
            conn.commit()
            return []

        workers = min(SYNC_MAX_WORKERS, max(1, len(rows)))
        outcomes: list[FetchOutcome | None] = [None] * len(rows)
        with ThreadPoolExecutor(max_workers=workers) as pool:
            future_to_idx = {
                pool.submit(_fetch_feed_http, row): i
                for i, row in enumerate(rows)
            }
            for fut in as_completed(future_to_idx):
                idx = future_to_idx[fut]
                try:
                    outcomes[idx] = fut.result()
                except Exception as exc:
                    r = rows[idx]
                    outcomes[idx] = FetchOutcome(
                        feed_id=r["id"],
                        url=r["url"],
                        status_code=0,
                        body=None,
                        error=_format_sync_exception(exc),
                        response_etag=None,
                        response_last_modified=None,
                    )

        failures: list[SyncFailure] = []
        for row, outcome in zip(rows, outcomes, strict=True):
            assert outcome is not None
            err = _merge_feed_fetch(conn, row, outcome)
            if err:
                failures.append(
                    {
                        "feed_id": row["id"],
                        "url": row["url"],
                        "error": err,
                    }
                )
        conn.commit()
        return failures
    finally:
        conn.close()


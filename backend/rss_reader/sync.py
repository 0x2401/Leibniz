"""Fetch remote feeds, parse entries, and persist items."""

from __future__ import annotations

import re
import sqlite3
from collections.abc import Mapping
from datetime import datetime, timezone
from typing import Any, TypedDict

import feedparser
import httpx

from .config import (
    FEED_FETCH_HEADERS,
    FETCH_TIMEOUT,
    ITEM_SUMMARY_MAX,
    LAST_ERROR_MAX_LEN,
)
from .database import get_db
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


def sync_feed(conn: sqlite3.Connection, feed_row: sqlite3.Row) -> str | None:
    feed_id = feed_row["id"]
    url = feed_row["url"]
    now = utc_now_iso()
    try:
        response = httpx.get(
            url,
            follow_redirects=True,
            timeout=FETCH_TIMEOUT,
            headers=FEED_FETCH_HEADERS,
        )
        response.raise_for_status()
        parsed = feedparser.parse(response.content)
    except Exception as exc:
        msg = _format_sync_exception(exc)
        conn.execute(
            "UPDATE feeds SET last_sync_at = ?, last_error = ? WHERE id = ?",
            (now, msg, feed_id),
        )
        return msg

    new_title = parsed.feed.get("title")
    if feed_row["user_renamed"]:
        conn.execute(
            "UPDATE feeds SET last_sync_at = ?, last_error = NULL WHERE id = ?",
            (now, feed_id),
        )
    else:
        conn.execute(
            """
            UPDATE feeds SET title = COALESCE(?, title), last_sync_at = ?,
            last_error = NULL WHERE id = ?
            """,
            (new_title, now, feed_id),
        )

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
        conn.execute(
            """
            INSERT OR IGNORE INTO items
            (feed_id, item_key, title, link, summary, published_at, fetched_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (feed_id, key, title, link, summary, published, now),
        )
    return None


def sync_all() -> list[SyncFailure]:
    conn = get_db()
    rows = conn.execute(
        "SELECT id, url, title, user_renamed FROM feeds"
    ).fetchall()
    failures: list[SyncFailure] = []
    for row in rows:
        err = sync_feed(conn, row)
        if err:
            failures.append(
                {
                    "feed_id": row["id"],
                    "url": row["url"],
                    "error": err,
                }
            )
    conn.commit()
    conn.close()
    return failures

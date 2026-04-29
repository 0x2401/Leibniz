"""Flask HTTP routes and JSON API."""

from __future__ import annotations

import sqlite3
from typing import Any

from flask import Blueprint, jsonify, request, send_from_directory

from .config import ALL_ITEMS_LIMIT, STATIC
from .database import (
    ITEMS_LIST_SQL,
    LIST_FEEDS_SQL,
    SELECT_FEED_BY_ID_SQL,
    SELECT_FEED_BY_URL_SQL,
    get_db,
    rows_to_dicts,
)
from .sync import sync_all, sync_feed
from .util import utc_now_iso

bp = Blueprint("rss_reader", __name__)


@bp.route("/")
def index() -> Any:
    return send_from_directory(STATIC, "index.html")


@bp.route("/api/feeds", methods=["GET"])
def list_feeds() -> Any:
    conn = get_db()
    rows = conn.execute(LIST_FEEDS_SQL).fetchall()
    conn.close()
    return jsonify(rows_to_dicts(rows))


@bp.route("/api/feeds", methods=["POST"])
def add_feed() -> Any:
    data = request.get_json(silent=True) or {}
    url = (data.get("url") or "").strip()
    if not url:
        return jsonify({"error": "url required"}), 400
    created = utc_now_iso()
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO feeds (url, title, created_at) VALUES (?, ?, ?)",
            (url, None, created),
        )
        conn.commit()
        row = conn.execute(SELECT_FEED_BY_URL_SQL, (url,)).fetchone()
    except sqlite3.IntegrityError:
        conn.close()
        return jsonify({"error": "feed already exists"}), 409

    sync_feed(conn, row)
    conn.commit()
    row = conn.execute(SELECT_FEED_BY_ID_SQL, (row["id"],)).fetchone()
    conn.close()
    return jsonify(dict(row)), 201


@bp.route("/api/feeds/<int:feed_id>", methods=["PATCH", "DELETE"])
def feed_by_id(feed_id: int) -> Any:
    if request.method == "DELETE":
        conn = get_db()
        cur = conn.execute("DELETE FROM feeds WHERE id = ?", (feed_id,))
        conn.commit()
        if cur.rowcount == 0:
            conn.close()
            return jsonify({"error": "feed not found"}), 404
        conn.close()
        return jsonify({"ok": True})

    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    if not title:
        return jsonify({"error": "title required"}), 400
    conn = get_db()
    cur = conn.execute(
        "UPDATE feeds SET title = ?, user_renamed = 1 WHERE id = ?",
        (title, feed_id),
    )
    if cur.rowcount == 0:
        conn.close()
        return jsonify({"error": "feed not found"}), 404
    conn.commit()
    row = conn.execute(SELECT_FEED_BY_ID_SQL, (feed_id,)).fetchone()
    conn.close()
    return jsonify(dict(row))


@bp.route("/api/items/clear", methods=["POST"])
def clear_items() -> Any:
    conn = get_db()
    count = conn.execute("SELECT COUNT(*) FROM items").fetchone()[0]
    conn.execute("DELETE FROM items")
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "deleted": count})


@bp.route("/api/items", methods=["GET"])
def list_items() -> Any:
    feed_id = request.args.get("feed_id", type=int)
    limit = ALL_ITEMS_LIMIT if feed_id is None else -1
    conn = get_db()
    rows = conn.execute(ITEMS_LIST_SQL, (feed_id, feed_id, limit)).fetchall()
    conn.close()
    return jsonify(rows_to_dicts(rows))


@bp.route("/api/sync", methods=["POST"])
def sync() -> Any:
    failures = sync_all()
    return jsonify({"ok": True, "errors": failures})

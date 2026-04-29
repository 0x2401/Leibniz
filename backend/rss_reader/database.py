"""SQLite connection, schema, migrations, and row helpers."""

from __future__ import annotations

import sqlite3
from typing import Any

from flask import g

from .config import DB_PATH

SQL_INIT = """
CREATE TABLE IF NOT EXISTS feeds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url TEXT NOT NULL UNIQUE,
    title TEXT,
    created_at TEXT NOT NULL,
    last_sync_at TEXT,
    user_renamed INTEGER NOT NULL DEFAULT 0,
    last_error TEXT
);
CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    feed_id INTEGER NOT NULL REFERENCES feeds(id) ON DELETE CASCADE,
    item_key TEXT NOT NULL,
    title TEXT,
    link TEXT NOT NULL,
    summary TEXT,
    published_at TEXT,
    fetched_at TEXT NOT NULL,
    UNIQUE(feed_id, item_key)
);
"""

_SELECT_FEED_COLUMNS = """
SELECT id, url, title, created_at, last_sync_at, user_renamed, last_error,
       etag, last_modified
FROM feeds
"""

LIST_FEEDS_SQL = (
    _SELECT_FEED_COLUMNS.strip()
    + "\nORDER BY title COLLATE NOCASE NULLS LAST, url\n"
)

SELECT_FEED_BY_URL_SQL = _SELECT_FEED_COLUMNS.strip() + "\nWHERE url = ?\n"

SELECT_FEED_BY_ID_SQL = _SELECT_FEED_COLUMNS.strip() + "\nWHERE id = ?\n"

ITEMS_LIST_SQL = """
SELECT i.id, i.feed_id, i.title, i.link, i.summary, i.published_at, i.fetched_at,
       f.title AS feed_title, f.url AS feed_url
FROM items i
JOIN feeds f ON f.id = i.feed_id
WHERE (? IS NULL OR i.feed_id = ?)
ORDER BY COALESCE(i.published_at, i.fetched_at) DESC
LIMIT ? OFFSET ?
"""

ITEMS_COUNT_SQL = """
SELECT COUNT(*) FROM items i
WHERE (? IS NULL OR i.feed_id = ?)
"""


def configure_connection(conn: sqlite3.Connection) -> None:
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA synchronous = NORMAL")
    conn.execute("PRAGMA cache_size = -64000")
    conn.execute("PRAGMA mmap_size = 268435456")
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        conn = sqlite3.connect(DB_PATH, check_same_thread=False)
        configure_connection(conn)
        g.db = conn
    return g.db


def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    configure_connection(conn)
    return conn


def init_db() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = get_db_connection()
    conn.executescript(SQL_INIT)
    feed_cols = {row[1] for row in conn.execute("PRAGMA table_info(feeds)")}
    if "user_renamed" not in feed_cols:
        conn.execute(
            "ALTER TABLE feeds ADD COLUMN user_renamed INTEGER NOT NULL DEFAULT 0"
        )
    if "last_error" not in feed_cols:
        conn.execute("ALTER TABLE feeds ADD COLUMN last_error TEXT")
    if "etag" not in feed_cols:
        conn.execute("ALTER TABLE feeds ADD COLUMN etag TEXT")
    if "last_modified" not in feed_cols:
        conn.execute("ALTER TABLE feeds ADD COLUMN last_modified TEXT")
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_items_feed_id ON items (feed_id)"
    )
    conn.execute(
        """
        CREATE INDEX IF NOT EXISTS idx_items_feed_sort
        ON items (feed_id, published_at DESC, fetched_at DESC)
        """
    )
    conn.commit()
    conn.close()


def rows_to_dicts(rows: list[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(r) for r in rows]

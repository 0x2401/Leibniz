"""Paths and tunable settings for the RSS reader."""

from __future__ import annotations

import os
from pathlib import Path

PACKAGE_ROOT = Path(__file__).resolve().parent
BACKEND_ROOT = PACKAGE_ROOT.parent

if BACKEND_ROOT.name == "backend":
    DEPLOY_ROOT = BACKEND_ROOT.parent
else:
    DEPLOY_ROOT = BACKEND_ROOT

STATIC = DEPLOY_ROOT / "static"

_db_env = os.environ.get("RSS_READER_DB")
if _db_env:
    DB_PATH = Path(_db_env).resolve()
elif BACKEND_ROOT.name == "backend":
    DB_PATH = DEPLOY_ROOT / "rss_reader.db"
else:
    DB_PATH = BACKEND_ROOT / "rss_reader.db"

FETCH_TIMEOUT = 30.0
ITEM_SUMMARY_MAX = 8000
ALL_ITEMS_LIMIT = 500
DEFAULT_FEED_ITEMS_LIMIT = 200
MAX_PAGE_ITEMS = 500
SYNC_MAX_WORKERS = 12
LAST_ERROR_MAX_LEN = 500

FEED_FETCH_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": (
        "application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.8"
    ),
}

"""Application factory."""

from __future__ import annotations

from flask import Flask

from .config import STATIC
from .database import init_db
from .routes import bp


def create_app() -> Flask:
    init_db()
    app = Flask(__name__, static_folder=str(STATIC))
    app.register_blueprint(bp)
    return app

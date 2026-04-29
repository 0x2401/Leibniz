"""Application factory."""

from __future__ import annotations

from flask import Flask, g

from .config import STATIC
from .database import init_db
from .json_provider import OrjsonProvider
from .routes import bp


def create_app() -> Flask:
    init_db()
    app = Flask(__name__, static_folder=str(STATIC))
    app.json = OrjsonProvider(app)
    app.register_blueprint(bp)

    @app.teardown_appcontext
    def close_db(_exc: object) -> None:
        db = g.pop("db", None)
        if db is not None:
            db.close()

    return app

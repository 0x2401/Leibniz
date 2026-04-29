"""WSGI entry: run with PYTHONPATH=backend or `cd backend && python app.py`."""

from __future__ import annotations

from rss_reader import create_app

app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=3000, debug=True)

"""JSON serialization using orjson for API responses."""

from __future__ import annotations

import typing as t

import orjson
from flask.json.provider import DefaultJSONProvider


class OrjsonProvider(DefaultJSONProvider):
    def dumps(self, obj: t.Any, **kwargs: t.Any) -> str:
        kwargs.pop("option", None)
        return orjson.dumps(obj).decode()

    def loads(self, s: str | bytes, **kwargs: t.Any) -> t.Any:
        if isinstance(s, str):
            s = s.encode()
        return orjson.loads(s)

#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

echo "== npm install + Vite build (static/) =="
npm install
npm run build

echo "== Python venv =="
if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 is required to run the backend."
  exit 1
fi
if [[ ! -f "$ROOT/venv/bin/activate" ]]; then
  python3 -m venv "$ROOT/venv"
fi
set +u
# shellcheck disable=SC1091
source "$ROOT/venv/bin/activate"
set -u
pip install -r "$ROOT/backend/requirements.txt"

echo "== Backend http://127.0.0.1:3000 (Ctrl+C to stop) =="
cd "$ROOT/backend"
exec python app.py

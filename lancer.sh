#!/usr/bin/env bash
# Lance le tuteur : ./lancer.sh [port]   puis ouvrir http://localhost:8000/HTML/index.html
cd "$(dirname "$0")"
PORT=${1:-8000}
( sleep 1; xdg-open "http://localhost:$PORT/HTML/index.html" >/dev/null 2>&1 || true ) &
python3 serveur.py "$PORT"

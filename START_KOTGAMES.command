#!/bin/bash
# ============================================================
#  kotgames — start the REAL server
#  Double-click this file, or run: ./START_KOTGAMES.command
# ============================================================
cd "$(dirname "$0")"

echo "Starting kotgames server…"
echo

# free the port if something old is running
lsof -ti:8777 | xargs kill -9 2>/dev/null

python3 kotgames_server.py

# keep the terminal open if it crashed
echo
echo "Server stopped. Press any key to close."
read -n 1

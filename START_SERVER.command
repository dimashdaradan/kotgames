#!/bin/bash
# ============================================================
# STANDOFF 2 — Web Edition — LAN server launcher
# Double-click this file to start the multiplayer LAN server.
# Starts on port 8766 (the NEW link); port 8765 also kept as old link.
# ============================================================
cd "$(dirname "$0")"
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "127.0.0.1")
osascript -e "display notification \"NEW server running! Open: http://${IP}:8766\" with title \"STANDOFF 2 — LAN Server\" subtitle \"Multiplayer active\"" 2>/dev/null
echo "==============================================="
echo " STANDOFF 2 — LAN SERVER RUNNING (NEW LINK)"
echo ""
echo " Open the game on this Mac:"
echo "   http://localhost:8766      <-- NEW"
echo ""
echo " Open the game on other Wi-Fi devices:"
echo "   http://${IP}:8766          <-- NEW"
echo ""
echo " In the game menu: ▶ PLAY -> choose map,"
echo " or MULTIPLAYER (LAN) -> HOST -> share link"
echo ""
echo " Keep this window OPEN while playing."
echo " Press Ctrl+C here (or close window) to stop."
echo "=============================================="
PORT=8766 ruby server.rb

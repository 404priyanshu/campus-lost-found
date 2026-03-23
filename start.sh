#!/bin/bash
# Campus Lost & Found - One-command startup script
echo "🔍 Starting Campus Lost & Found Management System..."
echo ""

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Start backend
cd "$SCRIPT_DIR/server"
node --experimental-sqlite index.js &
SERVER_PID=$!
echo "✅ Backend started (PID $SERVER_PID) → http://localhost:5000"

sleep 2

# Start frontend
cd "$SCRIPT_DIR/client"
npm start &
CLIENT_PID=$!
echo "✅ Frontend starting → http://localhost:3000"
echo ""
echo "  Admin login: admin@campus.edu / admin123"
echo ""
echo "Press Ctrl+C to stop both servers"
trap "kill $SERVER_PID $CLIENT_PID 2>/dev/null; exit" INT
wait

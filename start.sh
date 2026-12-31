#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

BACKEND_PID=""
FRONTEND_PID=""
CLEANED_UP=0

stop_tree() {
  local pid="$1"
  if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
    pkill -TERM -P "$pid" 2>/dev/null || true
    kill -TERM "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
}

cleanup() {
  if [[ "$CLEANED_UP" -eq 1 ]]; then
    return
  fi
  CLEANED_UP=1
  echo ""
  echo "Stopping TradeDesk Paper services..."
  stop_tree "$FRONTEND_PID"
  stop_tree "$BACKEND_PID"
  echo "Stopped."
}

trap cleanup EXIT INT TERM

echo "1/5 Starting PostgreSQL (docker compose up -d)..."
docker compose -f "$ROOT_DIR/docker-compose.yml" up -d

echo "    Waiting for PostgreSQL to accept connections..."
for _ in $(seq 1 30); do
  if docker exec tradedesk_paper_db pg_isready -U tradedesk -d tradedesk_paper >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

if ! docker exec tradedesk_paper_db pg_isready -U tradedesk -d tradedesk_paper >/dev/null 2>&1; then
  echo "Error: PostgreSQL did not become ready in time." >&2
  exit 1
fi

if [[ ! -f "$BACKEND_DIR/.env" ]]; then
  echo "2/5 Creating backend/.env from backend/.env.example..."
  cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
else
  echo "2/5 Using existing backend/.env..."
fi

if [[ ! -d "$BACKEND_DIR/node_modules" ]]; then
  echo "    Installing backend dependencies..."
  npm --prefix "$BACKEND_DIR" install
fi

if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
  echo "    Installing frontend dependencies..."
  npm --prefix "$FRONTEND_DIR" install
fi

echo "3/5 Running PostgreSQL migrations..."
npm --prefix "$BACKEND_DIR" run migrate

echo "4/5 Starting Backend (http://localhost:8000)..."
npm --prefix "$BACKEND_DIR" run dev &
BACKEND_PID=$!

echo "5/5 Starting Frontend (http://localhost:5173)..."
npm --prefix "$FRONTEND_DIR" run dev &
FRONTEND_PID=$!

echo ""
echo "=================================================="
echo "  TradeDesk Paper is running!"
echo "  Frontend: http://localhost:5173"
echo "  Backend:  http://localhost:8000/health"
echo "  Press Ctrl+C to stop both servers."
echo "=================================================="
echo ""

wait -n "$BACKEND_PID" "$FRONTEND_PID"

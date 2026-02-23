#!/bin/bash
# ============================================================
#  Pets Go Home (Multi-City) - One-Click Startup Script
#  Starts all 3 services: Backend, ML Service, Frontend
# ============================================================

set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_PORT=3000
ML_PORT=8000
FRONTEND_PORT=3001

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color
BOLD='\033[1m'

echo ""
echo -e "${CYAN}${BOLD}🐶 Pets Go Home (Multi-City) — Starting All Services...${NC}"
echo -e "${CYAN}======================================================${NC}"
echo ""

# ----------------------------------------------------------
# Helper: check if a port is in use and optionally kill it
# ----------------------------------------------------------
check_port() {
    local port=$1
    local name=$2
    local pid=$(lsof -ti :$port 2>/dev/null)

    if [ -n "$pid" ]; then
        echo -e "${YELLOW}⚠  Port $port ($name) is occupied by PID $pid${NC}"
        echo -n "   Kill it and continue? [Y/n] "
        read -r answer
        if [[ "$answer" =~ ^[Nn]$ ]]; then
            echo -e "${RED}✗  Aborted. Free port $port manually and retry.${NC}"
            exit 1
        fi
        kill -9 $pid 2>/dev/null
        sleep 1
        echo -e "${GREEN}   ✓ Port $port cleared.${NC}"
    else
        echo -e "${GREEN}✓  Port $port ($name) is available.${NC}"
    fi
}

# ----------------------------------------------------------
# Step 0: Check .env configuration
# ----------------------------------------------------------
echo -e "${BOLD}[0/4] Checking configuration...${NC}"
if [ -f "$ROOT_DIR/backend/.env" ]; then
    echo -e "${GREEN}✓  backend/.env found.${NC}"
    # Check if Google Maps API key is set
    if grep -q 'GOOGLE_MAPS_API_KEY=.\+' "$ROOT_DIR/backend/.env" 2>/dev/null; then
        echo -e "${GREEN}✓  Google Maps API key configured — map tiles will use Google Maps.${NC}"
    else
        echo -e "${YELLOW}⚠  GOOGLE_MAPS_API_KEY not set — map will fall back to CARTO tiles.${NC}"
        echo -e "   ${BLUE}Set it in backend/.env to enable Google Maps.${NC}"
    fi
else
    echo -e "${YELLOW}⚠  backend/.env not found — using defaults.${NC}"
    if [ -f "$ROOT_DIR/backend/.env.example" ]; then
        echo -e "   ${BLUE}Tip: cp backend/.env.example backend/.env and fill in your keys.${NC}"
    fi
fi
echo ""

# ----------------------------------------------------------
# Step 1: Check all ports
# ----------------------------------------------------------
echo -e "${BOLD}[1/4] Checking ports...${NC}"
check_port $BACKEND_PORT "Backend"
check_port $ML_PORT "ML Service"
check_port $FRONTEND_PORT "Frontend"
echo ""

# ----------------------------------------------------------
# Step 2: Start Backend (Node.js + Express)
# ----------------------------------------------------------
echo -e "${BOLD}[2/4] Starting Backend...${NC}"
cd "$ROOT_DIR/backend"

if [ ! -d "node_modules" ]; then
    echo -e "  ${BLUE}→ Installing dependencies...${NC}"
    npm install --silent
fi

node index.js &
BACKEND_PID=$!
sleep 2

if lsof -ti :$BACKEND_PORT > /dev/null 2>&1; then
    echo -e "  ${GREEN}✓ Backend running on http://localhost:$BACKEND_PORT (PID: $BACKEND_PID)${NC}"
else
    echo -e "  ${RED}✗ Backend failed to start!${NC}"
    exit 1
fi
echo ""

# ----------------------------------------------------------
# Step 3: Start ML Service (Python + FastAPI)
# ----------------------------------------------------------
echo -e "${BOLD}[3/4] Starting ML Service...${NC}"
cd "$ROOT_DIR/ml_service"

if [ ! -d ".venv" ]; then
    echo -e "  ${BLUE}→ Creating virtual environment...${NC}"
    python3 -m venv .venv
fi

source .venv/bin/activate

# Check if dependencies are installed
if ! python -c "import fastapi" 2>/dev/null; then
    echo -e "  ${BLUE}→ Installing Python dependencies...${NC}"
    pip install -r requirements.txt --quiet
fi

# Check if DB is populated
if [ ! -f "$ROOT_DIR/backend/shelter.db" ] || [ ! -s "$ROOT_DIR/backend/shelter.db" ]; then
    echo -e "  ${BLUE}→ Processing multi-city data (Austin + Long Beach + San Jose)...${NC}"
    python process_data.py
fi

# Check if ML model is trained
if [ ! -f "$ROOT_DIR/ml_service/models/outcome_model.pkl" ]; then
    echo -e "  ${BLUE}→ Training ML model...${NC}"
    python train_model.py
fi

uvicorn app:app --port $ML_PORT &
ML_PID=$!
sleep 3

if lsof -ti :$ML_PORT > /dev/null 2>&1; then
    echo -e "  ${GREEN}✓ ML Service running on http://localhost:$ML_PORT (PID: $ML_PID)${NC}"
else
    echo -e "  ${RED}✗ ML Service failed to start!${NC}"
fi
echo ""

# ----------------------------------------------------------
# Step 4: Start Frontend (Vite + React)
# ----------------------------------------------------------
echo -e "${BOLD}[4/4] Starting Frontend...${NC}"
cd "$ROOT_DIR/frontend"

if [ ! -d "node_modules" ]; then
    echo -e "  ${BLUE}→ Installing dependencies...${NC}"
    npm install --silent
fi

npm run dev &
FRONTEND_PID=$!
sleep 3

if lsof -ti :$FRONTEND_PORT > /dev/null 2>&1; then
    echo -e "  ${GREEN}✓ Frontend running on http://127.0.0.1:$FRONTEND_PORT (PID: $FRONTEND_PID)${NC}"
else
    echo -e "  ${RED}✗ Frontend failed to start!${NC}"
fi

# ----------------------------------------------------------
# Summary
# ----------------------------------------------------------
echo ""
echo -e "${CYAN}======================================================${NC}"
echo -e "${GREEN}${BOLD}🎉 All services are running!${NC}"
echo ""
echo -e "  ${BOLD}Frontend:${NC}    http://127.0.0.1:$FRONTEND_PORT"
echo -e "  ${BOLD}Backend:${NC}     http://localhost:$BACKEND_PORT"
echo -e "  ${BOLD}ML Service:${NC}  http://localhost:$ML_PORT"
echo ""
echo -e "  ${BOLD}Cities:${NC}      Austin · Long Beach · San Jose"
echo -e "  ${BOLD}Map Tiles:${NC}   $(grep -q 'GOOGLE_MAPS_API_KEY=.\+' "$ROOT_DIR/backend/.env" 2>/dev/null && echo 'Google Maps' || echo 'CARTO (set GOOGLE_MAPS_API_KEY for Google Maps)')"
echo ""
echo -e "${YELLOW}Press Ctrl+C to stop all services.${NC}"
echo -e "${CYAN}======================================================${NC}"

# ----------------------------------------------------------
# Trap Ctrl+C to cleanly stop all services
# ----------------------------------------------------------
cleanup() {
    echo ""
    echo -e "${YELLOW}Shutting down all services...${NC}"
    kill $BACKEND_PID $ML_PID $FRONTEND_PID 2>/dev/null
    wait $BACKEND_PID $ML_PID $FRONTEND_PID 2>/dev/null
    echo -e "${GREEN}✓ All services stopped.${NC}"
    exit 0
}

trap cleanup SIGINT SIGTERM

# Keep script running
wait

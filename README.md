# TradeDesk Paper

Free Indian F&O Paper Trading Terminal, restructured into Clean Architecture:

- **`backend/`**: TypeScript + Node.js + Express + PostgreSQL (`domain → application → infrastructure → presentation`)
- **`frontend/`**: React Web (Vite) + TypeScript + Tailwind CSS + TanStack Query + React Router (`src/app/` thin routes + `src/features/<FeatureName>/` Clean Architecture slices)
- **`legacy/`**: Original Python/FastAPI/SQLite + Vanilla JS implementation archived for reference.

## Quick Start

### One-Command Start (Recommended)
```bash
./start.sh
```
This starts PostgreSQL (`docker compose up -d`), creates `backend/.env` if missing, installs any missing `node_modules`, runs database migrations, and launches both the backend (`http://localhost:8000`) and frontend (`http://localhost:5173`). Press `Ctrl+C` to stop both servers.

### Manual Start

#### 1. Start PostgreSQL
```bash
docker compose up -d
```

### 2. Backend (`http://localhost:8000`)
```bash
cd backend
cp .env.example .env
npm install
npm run migrate
npm run dev
```

Run backend checks & tests:
```bash
cd backend
npm run typecheck
npm run build
npm run lint
npm test
```

### 3. Frontend (`http://localhost:5173`)
```bash
cd frontend
npm install
npm run dev
```

Run frontend checks & production build:
```bash
cd frontend
npm run typecheck
npm run lint
npm run build
```

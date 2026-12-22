# Krikbuzz Live

Real-time cricket match centre. This repository currently contains the Milestone 1 scaffold: a React client, an Express API, and local MongoDB and Redis. Authentication, live scoring, WebSockets, and AI are not built yet.

## Prerequisites

- Node.js 20 or newer
- Docker, when you want local MongoDB and Redis

## Setup

From the repository root:

```bash
npm install
cp .env.example .env
```

On Windows PowerShell, copy the example env file with:

```powershell
Copy-Item .env.example .env
```

Start the databases:

```bash
npm run infra
```

The API does not connect to MongoDB or Redis yet. Compose is here so later milestones can use the same local services.

## Run

Two terminals, each from the repository root:

```bash
npm run dev:server
npm run dev:client
```

Or both together:

```bash
npm run dev
```

- API: http://localhost:4000
- Web app: http://localhost:5173

The client proxies `/api` to the API, so the health check works from the web app without extra CORS setup during development. Each app still starts on its own.

Check the contract endpoint:

```bash
curl http://localhost:4000/api/health
```

Expected body:

```json
{ "status": "ok" }
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | API and web app together |
| `npm run dev:server` | API only, restarted on file changes |
| `npm run dev:client` | Web app only |
| `npm run start` | API without file watching |
| `npm run infra` | MongoDB and Redis in Docker |
| `npm run infra:down` | Stop those containers |

## Layout

- `client` — Vite, React, and Tailwind
- `server` — Express
- `.env` — local settings, loaded from the repository root (not committed)

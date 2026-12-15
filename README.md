# DeployWatch

DeployWatch is a full-stack deployment, incident, and project health tracking platform built with Node.js, Express, TypeScript, MongoDB/Mongoose, and React.

## Features

- **Authentication & RBAC:** JWT access tokens (in-memory on client), httpOnly refresh cookies, and `admin`, `developer`, and `viewer` roles.
- **Projects:** Project creation, archive/unarchive, member management, and project-scoped access control.
- **Deployments:** Release tracking across `development`, `staging`, and `production` with validated status transitions (`pending`, `in_progress`, `success`, `failed`, `rolled_back`) and duration tracking.
- **Incidents:** Severity levels (`low`, `medium`, `high`, `critical`), optional deployment linkage, status lifecycle (`open`, `investigating`, `mitigated`, `resolved`), and an append-only timeline.
- **Dashboard, Analytics & Activity:** Aggregated 30-day metrics, 7/30/90-day frequency/MTTR charts, and a project-scoped audit log.

## Tech Stack

- **Server:** Node.js >= 20, Express 5, TypeScript, MongoDB, Mongoose, Zod, Helmet, JWT, bcrypt, Jest, Supertest, `mongodb-memory-server`.
- **Client:** React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, React Router, Axios, Recharts, Sonner.

## Architecture

- **Modular Monolith (`server/`):** `routes -> controllers -> services -> models`. Controllers are thin and validate via Zod (`validate` middleware); services own business rules and database access; centralized `errorHandler` formats all errors.
- **Auth Flow:** Access tokens live only in React/Axios memory (never `localStorage` or `sessionStorage`). `POST /api/v1/auth/refresh` uses an `httpOnly` cookie (`withCredentials: true`) with single-flight retry on `401`.
- **Roles & Permissions:**
  - `admin`: Full access across all projects, user role management (`/api/v1/users`), and project hard deletion.
  - `developer`: Create projects; create/update deployments and incidents within owned or member projects.
  - `viewer`: Read-only access to projects they are members of.

## Repository Structure

```text
DeployWatch/
├── client/                 # React SPA (Vite + Tailwind + shadcn/ui)
├── server/                 # Express API + Mongoose models + Jest tests
├── docs/
│   ├── API_CHEATSHEET.md   # Endpoint contracts & status transition maps
│   └── PROGRESS.md         # Milestone checklist
├── render.yaml             # Single-service Render Blueprint
└── .env.example            # Server environment template
```

## Local Setup

1. **Configure environment:**
   Copy `.env.example` to `server/.env` and set `MONGODB_URI` (local MongoDB or MongoDB Atlas URI) and two distinct 32+ character secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
2. **Install dependencies:**
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```
3. **Seed demo data (optional, non-production only):**
   ```bash
   cd server && npm run seed -- --confirm
   ```
4. **Run in development:**
   ```bash
   # Terminal 1
   cd server && npm run dev

   # Terminal 2
   cd client && npm run dev
   ```
   Client runs on `http://localhost:5173` and proxies `/api` to `http://localhost:5000`.

## Environment Variables

### Server (`server/.env`)

| Variable | Description | Default / Example |
|---|---|---|
| `NODE_ENV` | `development` \| `test` \| `production` | `development` |
| `PORT` | HTTP server port | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/deploywatch` |
| `JWT_ACCESS_SECRET` | Access token secret (min 32 chars, no `replace-with` in prod) | — |
| `JWT_REFRESH_SECRET` | Refresh token secret (must differ from access secret) | — |
| `JWT_ACCESS_EXPIRES_IN` | Access token TTL | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token TTL | `7d` |
| `CLIENT_ORIGIN` | Allowed CORS origin | `http://localhost:5173` |
| `BCRYPT_SALT_ROUNDS` | bcrypt cost factor (4–15) | `12` |

### Client (`client/.env`)

| Variable | Description | Default |
|---|---|---|
| `VITE_API_BASE_URL` | API base path | `/api/v1` |

## Scripts

| Directory | Command | Purpose |
|---|---|---|
| `server/` | `npm run dev` | Start API with `tsx watch` |
| `server/` | `npm run build` | Compile TypeScript to `dist/` |
| `server/` | `npm run start` | Run compiled `dist/server.js` |
| `server/` | `npm run typecheck` | Run `tsc --noEmit` |
| `server/` | `npm test` | Run Jest + Supertest suite |
| `server/` | `npm run seed -- --confirm` | Seed deterministic demo data |
| `client/` | `npm run dev` | Start Vite dev server |
| `client/` | `npm run build` | Typecheck and build `client/dist/` |
| `client/` | `npm run lint` | Run ESLint |

## Demo Accounts (Seed Data Only)

After running `npm run seed -- --confirm` (password for all three: `Demo@12345`):

- `admin@deploywatch.dev` (`admin`)
- `dev@deploywatch.dev` (`developer`)
- `viewer@deploywatch.dev` (`viewer`)

## API Overview

See [docs/API_CHEATSHEET.md](docs/API_CHEATSHEET.md) for the complete endpoint reference, request/response shapes, and status transition maps.

## Testing

- **Backend:** `cd server && npm test` runs 18 Jest suites (69 tests) against `mongodb-memory-server`, covering models, auth, users, projects, deployments, incidents, activity, dashboard, and analytics.
- **Frontend:** Verified with `npm run build` (`tsc -b && vite build`) and `npm run lint`. No automated frontend unit tests are included.

## Deployment (MongoDB Atlas + Render)

The repository includes [render.yaml](render.yaml) to deploy both the API and built React SPA as a single Node web service:

1. Create a MongoDB Atlas cluster, database user, and Network Access rule (`0.0.0.0/0` is required for Render free tier since outbound IPs are dynamic; use a strong password). Ensure the URI ends with `/deploywatch`.
2. In Render, create a new Blueprint from your GitHub repository.
3. Set `MONGODB_URI` and `CLIENT_ORIGIN` (your `https://<service>.onrender.com` URL) in Render environment variables and redeploy if needed.
4. Optionally seed Atlas from your local machine by setting `MONGODB_URI` in `server/.env` and running `cd server && npm run seed -- --confirm`.

## Known Limitations

- Refresh tokens are stateless JWTs and are not stored in a server-side revocation list.
- Role changes take effect on existing sessions when the access token refreshes (up to 15 minutes).
- Non-admin project owners cannot browse the user directory (`GET /api/v1/users` is admin-only), so they add members by user ID.
- No automated frontend unit/E2E tests.
- Render free-tier services spin down after ~15 minutes of inactivity (~1 minute cold start).

## Development Notes

- Designed and developed using own engineering knowledge with general reference files.
- Used the **Code0 VS Code extension** for debugging and analyzing deployment code.

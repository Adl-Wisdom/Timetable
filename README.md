# UniFlow Timetable Application

Production-ready standalone Timetable management application consisting of a Next.js 14 admin frontend (`admin/`), an Express + TypeScript + Prisma backend (`backend/`), a Python Google OR-Tools CP-SAT schedule solver, and a MySQL 8 database.

> **Data Privacy Notice**: When hosting on a personal VPS prior to official university authorization, populate the database with **synthetic test data only**. Do not upload real student personal information, grades, attendance records, or other university records without formal approval.

## Architecture

| Component | Technology | Internal Port | Notes |
| --- | --- | --- | --- |
| Frontend (`admin/`) | Next.js 14 (App Router, `output: "standalone"`), React 18, Tailwind CSS, TanStack Query | `3003` | Healthcheck at `GET /api/health` |
| Backend (`backend/`) | Express 4, TypeScript, Prisma 6, JWT + bcrypt, SHA-256 API keys | `3011` | Healthcheck at `GET /health` (verifies MySQL connectivity) |
| AI Schedule Solver | Python 3 + Google OR-Tools (`cp_model`) | subprocess | Bundled in `backend/Dockerfile` at `/opt/solver-venv/bin/python` |
| Database | MySQL 8.0 | `3306` (internal only) | Persistent Docker volume `mysql_data` |

### Key Modules

- **Timetable / Monthly Schedule**: Month overview, interactive builder, drag-and-drop editing, conflict checks (teacher, group, room), read-only view, and AI monthly schedule generation (OR-Tools CP-SAT solver).
- **Academic Entities**: Cohorts, parent groups, groups, students, teachers (with departments & availability), subjects, classrooms, time slots, and holidays.
- **Attendance & Grades**: Matrix editors and read-only views protected by role/permission checks (`VIEW_ATTENDANCE`, `EDIT_ATTENDANCE`, `VIEW_GRADES`, `EDIT_GRADES`).
- **External Read-Only API (`/api/v1/*`)**: Scoped API key management (`schedule`, `students`, `teachers`, `groups`, `subjects`, `attendance`, `grades`) authenticated via `X-Api-Key` or `Authorization: Bearer <key>` with SHA-256 hashed storage and rate limiting.

---

## Local Development Setup

### Prerequisites

- Node.js 20+ (tested on Node 22)
- MySQL 8.0 running locally
- Python 3.10+ with `ortools` (`pip install ortools==9.10.4067`) for AI schedule generation

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env with your local DATABASE_URL and JWT_SECRET
npm run prisma:generate
npm run db:migrate:deploy
npm run dev
```

To seed synthetic test data and a local admin account (for local dev / staging only):

```bash
SEED_ADMIN_EMAIL="admin@example.com" SEED_ADMIN_PASSWORD="<strong-password>" npm run db:seed
```

### 2. Frontend

```bash
cd admin
npm install
cp .env.example .env.local
# Ensure NEXT_PUBLIC_API_URL=http://localhost:3011
npm run dev
```

Open `http://localhost:3003`.

---

## Production Deployment with Dokploy (Docker Compose)

`docker-compose.yml` is designed for **Dokploy** with zero extra reverse-proxy containers—Dokploy's built-in Traefik proxy handles HTTPS certificates and domain routing.

### 1. Push Repository to GitHub

Make sure no `.env` files, logs, or local backups are committed (`.gitignore` already excludes them):

```bash
git init
git add .
git status   # Verify NO .env, .env.local, backups/, or *.log files are staged
git commit -m "Prepare Timetable app for production deployment"
git branch -M main
git remote add origin git@github.com:<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

### 2. Create Compose Project in Dokploy

1. In Dokploy, create a new **Project** and add a **Compose** service.
2. Connect your GitHub repository, branch (`main`), and set Compose Path to `docker-compose.yml`.
3. Open the **Environment** tab in Dokploy and paste the variables from `.env.example`, replacing all `<CHANGE_ME_*>` values with real production values:
   - `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`
   - `DATABASE_URL` (pointing to host `mysql:3306` with URL-encoded `MYSQL_PASSWORD` and `?connection_limit=20&pool_timeout=20&connect_timeout=10`)
   - `JWT_SECRET` (at least 32 random chars, e.g. `openssl rand -hex 48`)
   - `CORS_ALLOWED_ORIGINS=https://timetable.yourdomain.com`
   - `NEXT_PUBLIC_API_URL=https://api.timetable.yourdomain.com`
   - Any optional integration keys (`GROQ_API_KEY`, `RESEND_API_KEY`, etc.)
4. Open the **Domains** tab in Dokploy and configure two HTTPS domains:
   - **Frontend**: `timetable.yourdomain.com` → Service `admin`, Container Port `3003`, HTTPS enabled (Let's Encrypt).
   - **Backend**: `api.timetable.yourdomain.com` → Service `backend`, Container Port `3011`, HTTPS enabled (Let's Encrypt).
5. Click **Deploy**.
   - MySQL starts first and passes its healthcheck.
   - Backend runs `prisma migrate deploy` automatically (safe, non-destructive) and starts on port `3011`.
   - Frontend builds with `NEXT_PUBLIC_API_URL` and starts on port `3003`.

### 3. Bootstrap Initial Admin Account (First Deployment Only)

After the stack is healthy, open a shell in the `backend` container (via Dokploy Terminal or `docker exec`) and create your initial admin user and permissions using synthetic data:

```bash
# Option A: Sync RBAC permissions + seed synthetic test data & admin user
SEED_ADMIN_EMAIL="admin@yourdomain.com" SEED_ADMIN_PASSWORD="<STRONG_PASSWORD>" npx prisma db seed

# Option B: Sync RBAC permissions only (if restoring from a backup)
npx tsx src/scripts/sync-access-control.ts
```

---

## Required Production Environment Variables

See [`.env.example`](.env.example) for the complete annotated template.

| Variable | Service | Required | Description |
| --- | --- | --- | --- |
| `MYSQL_DATABASE` | `mysql` | Yes | MySQL database name |
| `MYSQL_USER` | `mysql` | Yes | Non-root MySQL user |
| `MYSQL_PASSWORD` | `mysql` | Yes | Strong password for `MYSQL_USER` |
| `MYSQL_ROOT_PASSWORD` | `mysql` | Yes | Strong password for MySQL `root` |
| `DATABASE_URL` | `backend` | Yes | Prisma MySQL URL (`mysql://user:pass@mysql:3306/db?connection_limit=20&pool_timeout=20`) |
| `JWT_SECRET` | `backend` | Yes | Random secret (min 32 chars enforced in production) |
| `CORS_ALLOWED_ORIGINS` | `backend` | Yes | Comma-separated allowed browser origins (`https://timetable.yourdomain.com`) |
| `NEXT_PUBLIC_API_URL` | `admin` (build + run) | Yes | Single source of truth for backend API URL (`https://api.timetable.yourdomain.com`) |
| `SEED_ADMIN_EMAIL` | `backend` | No | Admin email automatically ensured on startup |
| `SEED_ADMIN_PASSWORD` | `backend` | No | Admin password automatically ensured on startup |
| `SEED_DEMO_DATA` | `backend` | No | Set `true` to seed synthetic demo data on startup (default `false`) |
| `TRUST_PROXY` | `backend` | No | Proxy hop count behind Dokploy Traefik (default `1` in production) |
| `RUN_MIGRATIONS_ON_START` | `backend` | No | Auto-run `prisma migrate deploy` on boot (default `true`) |
| `ALLOW_ADMIN_PURGE` | `backend` | No | Enables `/api/admin/purge` (default `false` in production) |
| `AI_DEBUG_MODE` | `backend` | No | Verbose AI query trace (default `false` in production) |
| `GROQ_API_KEY` | `backend` | No | Optional Groq API key for AI group layout helper |
| `RESEND_API_KEY` | `backend` | No | Optional Resend API key for email OTP / credential delivery |
| `GOOGLE_CLIENT_ID` | `backend` | No | Optional Google OAuth Client ID for Google Sign-In |

---

## Database Migrations, Backup & Restore

### Running Migrations Safely

Production uses `prisma migrate deploy` (never `prisma migrate reset` or `prisma db push --force-reset`).

```bash
# Inside backend container
./node_modules/.bin/prisma migrate status
./node_modules/.bin/prisma migrate deploy
```

### Backup Procedure

Run on your VPS (or schedule via Dokploy Scheduled Backups / cron):

```bash
# Find the MySQL container name
MYSQL_CONTAINER=$(docker ps --filter "name=mysql" --format "{{.Names}}" | head -n 1)

# Create a consistent, compressed logical backup
docker exec "$MYSQL_CONTAINER" sh -c \
  'exec mysqldump --single-transaction --routines --triggers --quick -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' \
  | gzip > "timetable_backup_$(date +%Y%m%d_%H%M%S).sql.gz"
```

### Restore Procedure

```bash
MYSQL_CONTAINER=$(docker ps --filter "name=mysql" --format "{{.Names}}" | head -n 1)

# Stop backend first to prevent concurrent writes during restore
# Then stream the backup back into MySQL:
gunzip -c timetable_backup_YYYYMMDD_HHMMSS.sql.gz | docker exec -i "$MYSQL_CONTAINER" sh -c \
  'exec mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"'
```

---

## Security Highlights

- **Strict Production CORS**: Only origins listed in `CORS_ALLOWED_ORIGINS` are permitted when `NODE_ENV=production`; rejected origins return `403` cleanly.
- **Rate Limiting**: Built-in rate limiting on `/api/auth/*`, `/api/v1/*` (per API key), and `/api/admin/ai-*` endpoints, proxy-aware via `TRUST_PROXY=1`.
- **Safe Error Handling & Log Redaction**: Internal error stacks are never returned to clients in production; sensitive fields (`password`, `token`, `authorization`, `x-api-key`, `secret`, `code`, `cookie`) are redacted in logs.
- **Destructive Action Guard**: `POST /api/admin/purge` is disabled by default in production unless `ALLOW_ADMIN_PURGE=true` is explicitly configured.
- **Non-Root Containers**: Both `backend` (`node`) and `admin` (`nextjs`) Docker containers run as unprivileged users, and MySQL is isolated on an internal Docker network with no public host port exposed.
- **HTTPS-Aware Cookies**: Frontend auth cookies automatically include the `Secure` attribute when served over HTTPS.

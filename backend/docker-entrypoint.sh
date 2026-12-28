#!/bin/sh
set -eu

if [ "${RUN_MIGRATIONS_ON_START:-true}" = "true" ]; then
  echo "[entrypoint] Running Prisma database migrations (prisma migrate deploy)..."
  ./node_modules/.bin/prisma migrate deploy
fi

if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then
  echo "[entrypoint] Seeding synthetic demo data & admin user (SEED_DEMO_DATA=true)..."
  ./node_modules/.bin/tsx prisma/seed.ts
elif [ -n "${SEED_ADMIN_EMAIL:-${ADMIN_EMAIL:-}}" ] && [ -n "${SEED_ADMIN_PASSWORD:-${ADMIN_PASSWORD:-}}" ]; then
  echo "[entrypoint] Bootstrapping admin user & RBAC permissions from environment..."
  node dist/scripts/bootstrap-admin.js
fi

echo "[entrypoint] Starting Timetable backend server..."
exec node dist/server.js

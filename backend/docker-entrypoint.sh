#!/bin/sh
set -eu

if [ "${RUN_MIGRATIONS_ON_START:-true}" = "true" ]; then
  echo "[entrypoint] Running Prisma database migrations (prisma migrate deploy)..."
  ./node_modules/.bin/prisma migrate deploy
fi

echo "[entrypoint] Starting Timetable backend server..."
exec node dist/server.js

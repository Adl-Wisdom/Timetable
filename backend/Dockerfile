# syntax=docker/dockerfile:1

# --- Stage 1: Build TypeScript & generate Prisma Client ---
FROM node:22-bookworm-slim AS builder

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json prisma.config.ts ./
COPY prisma ./prisma
COPY src ./src

RUN npx prisma generate \
  && npm run build

# --- Stage 2: Production runtime (Node.js + Python/OR-Tools solver) ---
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3011
ENV HOST=0.0.0.0
ENV UNIFLOW_PYTHON=/opt/solver-venv/bin/python

# Install runtime dependencies (openssl for Prisma, python3 + ortools for AI schedule solver)
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates python3 python3-venv \
  && python3 -m venv /opt/solver-venv \
  && /opt/solver-venv/bin/pip install --no-cache-dir --upgrade pip \
  && /opt/solver-venv/bin/pip install --no-cache-dir ortools==9.10.4067 \
  && rm -rf /var/lib/apt/lists/* /root/.cache

# Copy production package metadata and built artifacts
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/package-lock.json ./package-lock.json
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/prisma.config.ts ./prisma.config.ts

# Copy Python CP-SAT solver script required by AIScheduleGeneratorService
COPY --chown=node:node src/services/scheduling/solver/solve_monthly_schedule.py ./src/services/scheduling/solver/solve_monthly_schedule.py

# Copy startup entrypoint and prepare persistent uploads directory
COPY --chown=node:node docker-entrypoint.sh ./docker-entrypoint.sh
RUN sed -i 's/\r$//' ./docker-entrypoint.sh \
  && chmod +x ./docker-entrypoint.sh \
  && mkdir -p /app/uploads \
  && chown -R node:node /app/uploads

USER node

EXPOSE 3011

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3011) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["./docker-entrypoint.sh"]

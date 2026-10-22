# syntax=docker/dockerfile:1

# ---------- build: install everything, generate the Prisma client, compile TypeScript ----------
FROM node:24-bookworm-slim AS build
WORKDIR /app

# better-sqlite3 is a native module (build tools are the fallback if no prebuilt binary exists).
# openssl is needed by the Prisma schema engine that applies migrations.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY prisma ./prisma
COPY prisma7.config.ts tsconfig.json ./
# This URL only lets the Prisma tooling run while generating the client. It is not kept.
RUN DATABASE_URL="file:/tmp/generate-only.db" npx prisma generate

COPY src ./src
RUN npm run build

# ---------- tools: used to run migrations, the demo seed and restore ----------
FROM build AS tools
ENV NODE_ENV=production
RUN mkdir -p /data /backups && chown node:node /data /backups
USER node

# ---------- runtime: production dependencies and compiled code only ----------
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
RUN npm prune --omit=dev
COPY --from=build /app/dist ./dist

RUN mkdir -p /data /backups && chown node:node /data /backups
USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
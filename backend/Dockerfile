# ==============================================================
# Stage 1: Builder — install deps, generate Prisma, compile TS
# ==============================================================
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install all dependencies (including devDependencies for TypeScript)
RUN npm install

# Copy Prisma schema and generate client
COPY prisma ./prisma
RUN npx prisma generate --schema=prisma/schema

# Copy the rest of the source code
COPY . .

# Build the TypeScript code
RUN npm run build

# ==============================================================
# Stage 2: Production deps (separate for caching)
# ==============================================================
FROM node:20-alpine AS deps

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

# ==============================================================
# Stage 3: Runtime — Distroless (ZERO shell, ZERO package manager)
# ==============================================================
FROM gcr.io/distroless/nodejs20-debian12

WORKDIR /app

# Set node environment to production
ENV NODE_ENV=production

# Copy production node_modules from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy generated Prisma client from builder
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client

# Copy Prisma CLI + engines (required for `migrate deploy` in Cloud Run Job)
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder /app/node_modules/@prisma/engines ./node_modules/@prisma/engines

# Copy schema + migrations (required for `migrate deploy`)
COPY --from=builder /app/prisma ./prisma

# Copy built outputs from the builder stage
COPY --from=builder /app/dist ./dist

# Copy package.json for runtime metadata
COPY --from=builder /app/package.json ./

EXPOSE 8080

# Distroless: execute the JS entrypoint directly (no npm/shell available)
CMD ["dist/index.js"]

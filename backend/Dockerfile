# =============================================================================
# Booster 2.0 Backend - Production Dockerfile for Cloud Run
# Multi-stage build for optimized production image
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: Dependencies & Build
# -----------------------------------------------------------------------------
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package*.json ./
COPY prisma ./prisma

# Install all dependencies (including dev for build)
RUN npm install

# Generate Prisma client
RUN npx prisma generate --schema=prisma/schema

# Copy source code
COPY tsconfig.json ./
COPY src ./src

# Build the application
RUN npm run build

# -----------------------------------------------------------------------------
# Stage 2: Production image
# -----------------------------------------------------------------------------
FROM node:20-alpine AS production

WORKDIR /app

# Install security updates
RUN apk upgrade --no-cache

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S booster -u 1001 -G nodejs

# Copy only production dependencies
COPY package*.json ./
RUN npm install --only=production && npm cache clean --force

# Copy Prisma schema and generated client
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY prisma ./prisma

# Copy built application
COPY --from=builder /app/dist ./dist

# Set ownership to non-root user
RUN chown -R booster:nodejs /app

# Switch to non-root user
USER booster

# Expose port (Cloud Run uses PORT env variable)
EXPOSE 8080

# Environment variables
ENV NODE_ENV=production
ENV PORT=8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1

# Start the application
CMD ["node", "dist/index.js"]
# Force rebuild: 1771086521

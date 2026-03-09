
# =============================================================================
# Booster 2.0 Frontend - Production Dockerfile
# Multi-stage build: Node.js (Build) -> Nginx (Serve)
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: Build the React Application
# -----------------------------------------------------------------------------
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source code
COPY . .

# Build for production — API URLs injected via build args
ARG VITE_API_URL
ARG VITE_API_BASE_URL
ARG VITE_FMS_API_URL
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_FMS_API_URL=$VITE_FMS_API_URL

RUN npm run build

# -----------------------------------------------------------------------------
# Stage 2: Serve with Nginx
# -----------------------------------------------------------------------------
FROM nginx:alpine

# Remove default nginx static assets
RUN rm -rf /usr/share/nginx/html/*

# Copy built assets from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose port (Cloud Run expects 80 for HTTP containers)
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]

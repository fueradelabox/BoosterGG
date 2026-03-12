-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateTable
CREATE TABLE "RouteEmbedding" (
    "id" TEXT NOT NULL,
    "routeId" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "embedding" vector(768) NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RouteEmbedding_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RouteEmbedding_origin_idx" ON "RouteEmbedding"("origin");

-- CreateIndex
CREATE INDEX "RouteEmbedding_destination_idx" ON "RouteEmbedding"("destination");

CREATE EXTENSION IF NOT EXISTS vector;

-- CreateTable
CREATE TABLE "LogisticsMemory" (
    "id" TEXT NOT NULL,
    "origen" TEXT NOT NULL,
    "destino" TEXT NOT NULL,
    "vehiculo" TEXT NOT NULL,
    "litros_combustible" DOUBLE PRECISION NOT NULL,
    "kg_co2" DOUBLE PRECISION NOT NULL,
    "embedding" vector(768),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogisticsMemory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LogisticsMemory_origen_idx" ON "LogisticsMemory"("origen");

-- CreateIndex
CREATE INDEX "LogisticsMemory_destino_idx" ON "LogisticsMemory"("destino");


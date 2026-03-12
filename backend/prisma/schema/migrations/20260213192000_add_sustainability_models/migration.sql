-- CreateTable
CREATE TABLE "SustainabilityInitiative" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'INITIATIVE',
    "dataForAI" JSONB NOT NULL,
    "aiAnalysis" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SustainabilityInitiative_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ESGReport" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "publicationDate" TIMESTAMP(3) NOT NULL,
    "summaryDescription" TEXT,
    "documentUrl" TEXT,
    "aiAnalysis" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ESGReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SustainabilityInitiative_type_idx" ON "SustainabilityInitiative"("type");

-- CreateIndex
CREATE INDEX "ESGReport_year_idx" ON "ESGReport"("year");

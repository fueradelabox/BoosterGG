-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('DRAFT', 'ACTIVE', 'EXPIRED', 'TERMINATED');
CREATE TYPE "ContractType" AS ENUM ('TRANSPORT_SERVICE', 'FREIGHT_FORWARD', 'WAREHOUSE', 'MULTIMODAL');
CREATE TYPE "ClauseType" AS ENUM ('SLA', 'PENALTY', 'INSURANCE', 'LIABILITY', 'TERMINATION', 'FORCE_MAJEURE', 'PAYMENT', 'CONFIDENTIALITY', 'OTHER');
CREATE TYPE "RiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateTable: Contract
CREATE TABLE "Contract" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "contractType" "ContractType" NOT NULL,
    "status" "ContractStatus" NOT NULL DEFAULT 'DRAFT',
    "partyA" TEXT NOT NULL,
    "partyB" TEXT NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "totalValue" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'CLP',
    "rawText" TEXT NOT NULL,
    "summary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Contract_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ContractClause
CREATE TABLE "ContractClause" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "clauseType" "ClauseType" NOT NULL,
    "content" TEXT NOT NULL,
    "riskLevel" "RiskLevel" NOT NULL DEFAULT 'LOW',
    "riskNotes" TEXT,
    "clauseNumber" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContractClause_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ContractAnalysis
CREATE TABLE "ContractAnalysis" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "overallRiskScore" DOUBLE PRECISION NOT NULL,
    "overallRiskLevel" "RiskLevel" NOT NULL,
    "findings" JSONB NOT NULL,
    "recommendations" JSONB NOT NULL,
    "modelUsed" TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
    "analysisTimeMs" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContractAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Contract_userId_idx" ON "Contract"("userId");
CREATE INDEX "Contract_status_idx" ON "Contract"("status");
CREATE INDEX "Contract_contractType_idx" ON "Contract"("contractType");
CREATE INDEX "Contract_endDate_idx" ON "Contract"("endDate");
CREATE INDEX "ContractClause_contractId_idx" ON "ContractClause"("contractId");
CREATE INDEX "ContractClause_clauseType_idx" ON "ContractClause"("clauseType");
CREATE INDEX "ContractClause_riskLevel_idx" ON "ContractClause"("riskLevel");
CREATE INDEX "ContractAnalysis_contractId_idx" ON "ContractAnalysis"("contractId");
CREATE INDEX "ContractAnalysis_overallRiskLevel_idx" ON "ContractAnalysis"("overallRiskLevel");

-- AddForeignKey
ALTER TABLE "ContractClause" ADD CONSTRAINT "ContractClause_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContractAnalysis" ADD CONSTRAINT "ContractAnalysis_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

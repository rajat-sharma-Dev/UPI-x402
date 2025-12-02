-- CreateTable
CREATE TABLE "UsdcBatch" (
    "id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACCUMULATING',
    "totalUsdcAtomic" BIGINT NOT NULL,
    "paymentIds" TEXT[],
    "paymentCount" INTEGER NOT NULL DEFAULT 0,
    "selectedLpId" TEXT,
    "quotedRate" DECIMAL(18,6),
    "quotedAmountInr" BIGINT,
    "quotedAt" TIMESTAMP(3),
    "quoteExpiresAt" TIMESTAMP(3),
    "lpOrderId" TEXT,
    "actualAmountInr" BIGINT,
    "feesPaisa" BIGINT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "convertedAt" TIMESTAMP(3),
    "settledAt" TIMESTAMP(3),

    CONSTRAINT "UsdcBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LpQuote" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "lpProvider" TEXT NOT NULL,
    "lpName" TEXT,
    "rateInrPerUsdc" DECIMAL(18,6) NOT NULL,
    "estimatedInr" BIGINT NOT NULL,
    "feesPaisa" BIGINT NOT NULL,
    "validUntil" TIMESTAMP(3) NOT NULL,
    "isSelected" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LpQuote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Settlement" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "lpProvider" TEXT NOT NULL,
    "lpOrderId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "usdcSent" BIGINT NOT NULL,
    "usdReceived" DECIMAL(18,2),
    "usdcToUsdRate" DECIMAL(18,6),
    "expectedInr" BIGINT NOT NULL,
    "actualInr" BIGINT,
    "usdToInrRate" DECIMAL(18,6),
    "bankReference" TEXT,
    "bankCreditedAt" TIMESTAMP(3),
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "Settlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VaultHealthSnapshot" (
    "id" TEXT NOT NULL,
    "totalInrBalance" BIGINT NOT NULL,
    "pendingPayouts" BIGINT NOT NULL,
    "availableInr" BIGINT NOT NULL,
    "healthFactor" DECIMAL(10,4) NOT NULL,
    "utilizationRate" DECIMAL(5,2) NOT NULL,
    "minRequiredBalance" BIGINT NOT NULL,
    "optimalBalance" BIGINT NOT NULL,
    "shouldTriggerBatch" BOOLEAN NOT NULL DEFAULT false,
    "batchTriggerReason" TEXT,
    "snapshotAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VaultHealthSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UsdcBatch_status_idx" ON "UsdcBatch"("status");

-- CreateIndex
CREATE INDEX "UsdcBatch_createdAt_idx" ON "UsdcBatch"("createdAt");

-- CreateIndex
CREATE INDEX "UsdcBatch_settledAt_idx" ON "UsdcBatch"("settledAt");

-- CreateIndex
CREATE INDEX "LpQuote_batchId_idx" ON "LpQuote"("batchId");

-- CreateIndex
CREATE INDEX "LpQuote_lpProvider_idx" ON "LpQuote"("lpProvider");

-- CreateIndex
CREATE INDEX "LpQuote_validUntil_idx" ON "LpQuote"("validUntil");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_batchId_key" ON "Settlement"("batchId");

-- CreateIndex
CREATE INDEX "Settlement_lpOrderId_idx" ON "Settlement"("lpOrderId");

-- CreateIndex
CREATE INDEX "Settlement_status_idx" ON "Settlement"("status");

-- CreateIndex
CREATE INDEX "Settlement_bankCreditedAt_idx" ON "Settlement"("bankCreditedAt");

-- CreateIndex
CREATE INDEX "VaultHealthSnapshot_snapshotAt_idx" ON "VaultHealthSnapshot"("snapshotAt");

-- AddForeignKey
ALTER TABLE "LpQuote" ADD CONSTRAINT "LpQuote_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "UsdcBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "UsdcBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

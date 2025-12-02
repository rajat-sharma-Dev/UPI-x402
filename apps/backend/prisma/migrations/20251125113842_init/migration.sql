-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "paymentReference" TEXT NOT NULL,
    "x402Version" INTEGER NOT NULL DEFAULT 1,
    "network" TEXT NOT NULL,
    "asset" TEXT NOT NULL,
    "amountUSDC" TEXT NOT NULL,
    "payTo" TEXT NOT NULL,
    "payer" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "deadline" BIGINT NOT NULL,
    "nonce" TEXT NOT NULL,
    "signature" TEXT NOT NULL,
    "transactionHash" TEXT,
    "blockNumber" BIGINT,
    "blockTimestamp" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VaultLedgerEntry" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "payeeIdentifier" TEXT NOT NULL,
    "payeeName" TEXT,
    "amountINR" BIGINT NOT NULL,
    "amountUSDC" TEXT NOT NULL,
    "exchangeRate" DECIMAL(18,6) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "pspProvider" TEXT,
    "pspPayoutId" TEXT,
    "pspFees" BIGINT,
    "creditedAt" TIMESTAMP(3),
    "hedgedAt" TIMESTAMP(3),
    "paidOutAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VaultLedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HedgingRecord" (
    "id" TEXT NOT NULL,
    "vaultEntryId" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "amountUSDC" TEXT NOT NULL,
    "amountINR" BIGINT NOT NULL,
    "effectiveRate" DECIMAL(18,6) NOT NULL,
    "slippageBps" INTEGER NOT NULL,
    "transactionHash" TEXT,
    "executedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HedgingRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QRCodeCache" (
    "id" TEXT NOT NULL,
    "qrDataHash" TEXT NOT NULL,
    "qrType" TEXT NOT NULL,
    "rawData" TEXT NOT NULL,
    "payeeIdentifier" TEXT NOT NULL,
    "payeeName" TEXT,
    "amountINR" BIGINT,
    "metadata" JSONB,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QRCodeCache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KYCRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "walletAddress" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    "kycProvider" TEXT NOT NULL DEFAULT 'COINBASE',
    "kycReference" TEXT,
    "submittedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KYCRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KYTCheck" (
    "id" TEXT NOT NULL,
    "walletAddress" TEXT NOT NULL,
    "riskLevel" TEXT NOT NULL,
    "flags" JSONB NOT NULL,
    "provider" TEXT NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KYTCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "paymentId" TEXT,
    "userId" TEXT,
    "walletAddress" TEXT,
    "metadata" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReconciliationReport" (
    "id" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "totalPaymentsReceived" INTEGER NOT NULL,
    "totalUSDCReceived" TEXT NOT NULL,
    "totalINRCredited" BIGINT NOT NULL,
    "totalINRPaidOut" BIGINT NOT NULL,
    "discrepancies" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "generatedBy" TEXT,

    CONSTRAINT "ReconciliationReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookEvent" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "rawPayload" JSONB NOT NULL,
    "signature" TEXT,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "processedAt" TIMESTAMP(3),
    "processingError" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_paymentReference_key" ON "Payment"("paymentReference");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_transactionHash_key" ON "Payment"("transactionHash");

-- CreateIndex
CREATE INDEX "Payment_paymentReference_idx" ON "Payment"("paymentReference");

-- CreateIndex
CREATE INDEX "Payment_payer_idx" ON "Payment"("payer");

-- CreateIndex
CREATE INDEX "Payment_transactionHash_idx" ON "Payment"("transactionHash");

-- CreateIndex
CREATE INDEX "Payment_status_idx" ON "Payment"("status");

-- CreateIndex
CREATE INDEX "Payment_createdAt_idx" ON "Payment"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VaultLedgerEntry_paymentId_key" ON "VaultLedgerEntry"("paymentId");

-- CreateIndex
CREATE INDEX "VaultLedgerEntry_payeeIdentifier_idx" ON "VaultLedgerEntry"("payeeIdentifier");

-- CreateIndex
CREATE INDEX "VaultLedgerEntry_status_idx" ON "VaultLedgerEntry"("status");

-- CreateIndex
CREATE INDEX "VaultLedgerEntry_createdAt_idx" ON "VaultLedgerEntry"("createdAt");

-- CreateIndex
CREATE INDEX "HedgingRecord_vaultEntryId_idx" ON "HedgingRecord"("vaultEntryId");

-- CreateIndex
CREATE INDEX "HedgingRecord_venue_idx" ON "HedgingRecord"("venue");

-- CreateIndex
CREATE INDEX "HedgingRecord_executedAt_idx" ON "HedgingRecord"("executedAt");

-- CreateIndex
CREATE UNIQUE INDEX "QRCodeCache_qrDataHash_key" ON "QRCodeCache"("qrDataHash");

-- CreateIndex
CREATE INDEX "QRCodeCache_qrDataHash_idx" ON "QRCodeCache"("qrDataHash");

-- CreateIndex
CREATE INDEX "QRCodeCache_expiresAt_idx" ON "QRCodeCache"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "KYCRecord_userId_key" ON "KYCRecord"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "KYCRecord_walletAddress_key" ON "KYCRecord"("walletAddress");

-- CreateIndex
CREATE INDEX "KYCRecord_walletAddress_idx" ON "KYCRecord"("walletAddress");

-- CreateIndex
CREATE INDEX "KYCRecord_status_idx" ON "KYCRecord"("status");

-- CreateIndex
CREATE INDEX "KYTCheck_walletAddress_idx" ON "KYTCheck"("walletAddress");

-- CreateIndex
CREATE INDEX "KYTCheck_riskLevel_idx" ON "KYTCheck"("riskLevel");

-- CreateIndex
CREATE INDEX "KYTCheck_checkedAt_idx" ON "KYTCheck"("checkedAt");

-- CreateIndex
CREATE INDEX "AuditLog_eventType_idx" ON "AuditLog"("eventType");

-- CreateIndex
CREATE INDEX "AuditLog_paymentId_idx" ON "AuditLog"("paymentId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_walletAddress_idx" ON "AuditLog"("walletAddress");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "ReconciliationReport_periodStart_periodEnd_idx" ON "ReconciliationReport"("periodStart", "periodEnd");

-- CreateIndex
CREATE INDEX "ReconciliationReport_generatedAt_idx" ON "ReconciliationReport"("generatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "WebhookEvent_payloadHash_key" ON "WebhookEvent"("payloadHash");

-- CreateIndex
CREATE INDEX "WebhookEvent_provider_idx" ON "WebhookEvent"("provider");

-- CreateIndex
CREATE INDEX "WebhookEvent_eventType_idx" ON "WebhookEvent"("eventType");

-- CreateIndex
CREATE INDEX "WebhookEvent_processed_idx" ON "WebhookEvent"("processed");

-- CreateIndex
CREATE INDEX "WebhookEvent_receivedAt_idx" ON "WebhookEvent"("receivedAt");

-- AddForeignKey
ALTER TABLE "VaultLedgerEntry" ADD CONSTRAINT "VaultLedgerEntry_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HedgingRecord" ADD CONSTRAINT "HedgingRecord_vaultEntryId_fkey" FOREIGN KEY ("vaultEntryId") REFERENCES "VaultLedgerEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

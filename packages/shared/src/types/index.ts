/**
 * Shared TypeScript types for USDC → INR Payment Platform
 * 
 * These types are used across frontend, backend, and services.
 */

// ============================================
// X402 PROTOCOL TYPES
// ============================================

export type Network = 'base' | 'base-sepolia';

export type Resource = `http://${string}` | `https://${string}`;

export type Price = `$${number}` | TokenAmount;

export interface TokenAsset {
  address: `0x${string}`;
  decimals: number;
  eip712: {
    name: string;
    version: string;
  };
}

export interface TokenAmount {
  amount: string; // Atomic units (e.g., "1000000" for 1 USDC with 6 decimals)
  asset: TokenAsset;
}

export interface PaymentRequirements {
  scheme: 'exact';
  network: Network;
  maxAmountRequired: string;
  resource: Resource;
  description: string;
  mimeType: string;
  payTo: `0x${string}`;
  maxTimeoutSeconds: number;
  asset: `0x${string}`;
  outputSchema?: Record<string, any> | undefined; // Changed from null to undefined for x402 v0.7.3 compatibility
  extra: {
    name: string;
    version: string;
  };
}

export interface PaymentPayload {
  x402Version: number;
  scheme: 'exact';
  network: Network;
  asset: `0x${string}`;
  amount: string;
  payTo: `0x${string}`;
  resource: Resource;
  payer: `0x${string}`;
  deadline: number;
  nonce: string;
  signature: `0x${string}`;
}

export interface X402ErrorResponse {
  x402Version: number;
  error: string;
  accepts: PaymentRequirements[];
  payer?: `0x${string}`;
}

export interface PaymentResponse {
  isValid: boolean;
  invalidReason?: string;
  payer?: `0x${string}`;
  transactionHash?: `0x${string}`;
  blockNumber?: number;
}

// ============================================
// PAYMENT & VAULT TYPES
// ============================================

export enum PaymentStatus {
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  SETTLED = 'SETTLED',
  FAILED = 'FAILED',
  REVIEW = 'REVIEW',
}

export enum SettlementStatus {
  PENDING = 'PENDING',
  CREDITED = 'CREDITED',
  HEDGED = 'HEDGED',
  PAID_OUT = 'PAID_OUT',
  FAILED = 'FAILED',
}

export interface Payment {
  id: string;
  paymentReference: string; // Unique payment ID
  x402Version: number;
  network: Network;
  asset: `0x${string}`;
  amountUSDC: string; // In atomic units
  payTo: `0x${string}`;
  payer: `0x${string}`;
  resource: Resource;
  deadline: number;
  nonce: string;
  signature: `0x${string}`;
  status: PaymentStatus;
  transactionHash?: `0x${string}`;
  blockNumber?: number;
  blockTimestamp?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface VaultLedgerEntry {
  id: string;
  paymentId: string;
  payeeIdentifier: string; // UPI ID, phone, or wallet address
  amountINR: number; // Amount in INR (paisa)
  amountUSDC: string; // Amount in USDC atomic units
  exchangeRate: number; // USDC/INR rate at time of credit
  status: SettlementStatus;
  creditedAt?: Date;
  hedgedAt?: Date;
  paidOutAt?: Date;
  pspReference?: string; // Razorpay/Stripe payout ID
  createdAt: Date;
  updatedAt: Date;
}

// ============================================
// QR CODE TYPES
// ============================================

export enum QRType {
  UPI = 'UPI',
  PHONEPE = 'PHONEPE',
  PAYTM = 'PAYTM',
  GPAY = 'GPAY',
  BHIM = 'BHIM',
  UNKNOWN = 'UNKNOWN',
}

export interface ParsedQRData {
  type: QRType;
  rawData: string;
  payee: {
    upiId?: string;
    name?: string;
    phoneNumber?: string;
    merchantCode?: string;
  };
  amount?: number; // In INR
  currency?: string;
  note?: string;
  transactionRef?: string;
}

export interface NormalizedPayeeSettlement {
  payeeIdentifier: string; // Primary identifier for settlement
  payeeName?: string;
  amountINR: number; // In paisa (1 INR = 100 paisa)
  metadata: {
    originalQRType: QRType;
    merchantCode?: string;
    transactionRef?: string;
  };
}

// ============================================
// PSP ADAPTER TYPES
// ============================================

export enum PSPProvider {
  RAZORPAY = 'RAZORPAY',
  STRIPE = 'STRIPE',
}

export enum PSPPayoutStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REVERSED = 'REVERSED',
}

export interface PSPPayoutRequest {
  payeeIdentifier: string; // UPI ID or bank account
  amountINR: number; // In paisa
  externalReference: string; // Our payment reference
  metadata?: Record<string, any>;
}

export interface PSPPayoutResponse {
  pspPayoutId: string;
  status: PSPPayoutStatus;
  provider: PSPProvider;
  amountINR: number;
  fees?: number;
  completedAt?: Date;
  failureReason?: string;
  details?: Record<string, any>;
}

export interface PSPWebhookPayload {
  provider: PSPProvider;
  event: string;
  payoutId: string;
  status: PSPPayoutStatus;
  rawPayload: Record<string, any>;
  signature?: string;
}

// ============================================
// HEDGING ENGINE TYPES (STUBBED)
// ============================================

export enum HedgingVenue {
  AMM = 'AMM',
  CEX = 'CEX',
  OTC = 'OTC',
}

export interface HedgingRequest {
  amountUSDC: string; // In atomic units
  targetCurrency: 'INR';
  maxSlippageBps: number; // Basis points (e.g., 200 = 2%)
  urgency: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface HedgingResult {
  venue: HedgingVenue;
  amountUSDC: string;
  amountINR: number;
  effectiveRate: number;
  slippageBps: number;
  transactionHash?: `0x${string}`;
  executedAt: Date;
}

// ============================================
// COMPLIANCE TYPES (STUBBED)
// ============================================

export enum KYCStatus {
  NOT_STARTED = 'NOT_STARTED',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum KYTRiskLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export interface KYCRecord {
  userId: string;
  walletAddress: `0x${string}`;
  status: KYCStatus;
  kycProvider: string; // 'COINBASE' or other
  kycReference: string;
  submittedAt?: Date;
  approvedAt?: Date;
  rejectedAt?: Date;
  rejectionReason?: string;
}

export interface KYTCheck {
  walletAddress: `0x${string}`;
  riskLevel: KYTRiskLevel;
  flags: string[];
  provider: string;
  checkedAt: Date;
}

// ============================================
// API REQUEST/RESPONSE TYPES
// ============================================

export interface InitiatePaymentRequest {
  qrData: string; // Raw QR code data (base64 or string)
  qrType?: QRType; // Optional, will be auto-detected if not provided
  amountINR?: number; // Optional override (in paisa)
}

export interface InitiatePaymentResponse {
  paymentReference: string;
  x402Requirements: PaymentRequirements;
  normalizedPayee: NormalizedPayeeSettlement;
  expiresAt: Date;
}

export interface SubmitPaymentRequest {
  paymentReference: string;
  x402Payment: string; // Encoded X-PAYMENT header
}

export interface SubmitPaymentResponse {
  success: boolean;
  paymentId: string;
  status: PaymentStatus;
  transactionHash?: `0x${string}`;
  estimatedSettlementTime?: number; // Seconds
}

export interface PaymentStatusResponse {
  paymentId: string;
  paymentReference: string;
  status: PaymentStatus;
  settlementStatus?: SettlementStatus;
  transactionHash?: `0x${string}`;
  blockNumber?: number;
  paidOutAt?: Date;
  pspReference?: string;
}

// ============================================
// AUDIT & RECONCILIATION TYPES
// ============================================

export enum AuditEventType {
  PAYMENT_INITIATED = 'PAYMENT_INITIATED',
  PAYMENT_VERIFIED = 'PAYMENT_VERIFIED',
  PAYMENT_SETTLED = 'PAYMENT_SETTLED',
  VAULT_CREDITED = 'VAULT_CREDITED',
  HEDGING_EXECUTED = 'HEDGING_EXECUTED',
  PSP_PAYOUT_INITIATED = 'PSP_PAYOUT_INITIATED',
  PSP_PAYOUT_COMPLETED = 'PSP_PAYOUT_COMPLETED',
  PSP_PAYOUT_FAILED = 'PSP_PAYOUT_FAILED',
  KYC_SUBMITTED = 'KYC_SUBMITTED',
  KYC_APPROVED = 'KYC_APPROVED',
  KYT_CHECK_FAILED = 'KYT_CHECK_FAILED',
}

export interface AuditLog {
  id: string;
  eventType: AuditEventType;
  paymentId?: string;
  userId?: string;
  walletAddress?: `0x${string}`;
  metadata: Record<string, any>;
  createdAt: Date;
}

export interface ReconciliationReport {
  id: string;
  periodStart: Date;
  periodEnd: Date;
  totalPaymentsReceived: number;
  totalUSDCReceived: string;
  totalINRCredited: number;
  totalINRPaidOut: number;
  discrepancies: Array<{
    paymentId: string;
    type: string;
    description: string;
  }>;
  generatedAt: Date;
}

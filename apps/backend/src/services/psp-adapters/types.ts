/**
 * PSP Adapter Types
 * 
 * Common interfaces for Payment Service Provider integrations
 */

export enum PSPProvider {
  RAZORPAY = 'RAZORPAY',
  STRIPE = 'STRIPE',
}

export enum PayoutStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  PROCESSED = 'PROCESSED',
  REVERSED = 'REVERSED',
  FAILED = 'FAILED',
}

export interface PayoutRequest {
  // Unique reference ID from our system
  referenceId: string;
  
  // Payee details
  payeeIdentifier: string; // UPI ID, phone number, or account number
  payeeName?: string;
  
  // Amount in paisa (100 paisa = 1 INR)
  amountPaisa: number;
  
  // Optional metadata
  description?: string;
  metadata?: Record<string, any>;
}

export interface PayoutResponse {
  // PSP's unique payout ID
  payoutId: string;
  
  // Our reference ID (echoed back)
  referenceId: string;
  
  // Status
  status: PayoutStatus;
  
  // Amount
  amountPaisa: number;
  
  // Fees charged by PSP (in paisa)
  feesPaisa?: number;
  
  // Timestamps
  createdAt: Date;
  processedAt?: Date;
  
  // Error details if failed
  errorCode?: string;
  errorMessage?: string;
  
  // Raw response from PSP
  raw?: any;
}

export interface PayoutStatusResponse {
  payoutId: string;
  status: PayoutStatus;
  processedAt?: Date;
  errorCode?: string;
  errorMessage?: string;
}

export interface WebhookEvent {
  provider: PSPProvider;
  eventType: string;
  payoutId: string;
  status: PayoutStatus;
  timestamp: Date;
  raw: any;
}

/**
 * Base interface that all PSP adapters must implement
 */
export interface PSPAdapter {
  /**
   * Get provider name
   */
  getProvider(): PSPProvider;
  
  /**
   * Create a payout
   */
  createPayout(request: PayoutRequest): Promise<PayoutResponse>;
  
  /**
   * Get payout status
   */
  getPayoutStatus(payoutId: string): Promise<PayoutStatusResponse>;
  
  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(payload: string, signature: string): boolean;
  
  /**
   * Parse webhook event
   */
  parseWebhookEvent(payload: any): WebhookEvent;
}

/**
 * Liquidity Provider Adapter Types
 * 
 * Interfaces for OTC desks and liquidity providers that convert USDC→INR
 */

export enum LpProvider {
  OTC_DESK_1 = 'OTC_DESK_1',
  OTC_DESK_2 = 'OTC_DESK_2',
  BINANCE_P2P = 'BINANCE_P2P',
  MOCK_LP = 'MOCK_LP', // For testing
}

export enum ConversionStatus {
  PENDING = 'PENDING',
  USD_RECEIVED = 'USD_RECEIVED',
  INR_CONVERTING = 'INR_CONVERTING',
  INR_CREDITED = 'INR_CREDITED',
  FAILED = 'FAILED',
}

/**
 * Request to get a quote from LP
 */
export interface QuoteRequest {
  // Batch reference
  batchId: string;
  
  // USDC amount to convert (atomic units, 6 decimals)
  usdcAmountAtomic: bigint;
  
  // Optional: preferred settlement currency before INR
  intermediateCurrency?: 'USD' | 'EUR';
  
  // Quote validity window (seconds)
  validitySeconds?: number; // Default: 60s
}

/**
 * Quote response from LP
 */
export interface QuoteResponse {
  // Quote identification
  quoteId: string;
  lpProvider: LpProvider;
  lpName: string;
  
  // Rates
  usdcToUsdRate: number; // How many USD per 1 USDC (usually ~1.0)
  usdToInrRate: number;  // How many INR per 1 USD
  effectiveInrPerUsdc: number; // Combined rate: INR per USDC
  
  // Amounts
  usdcAmount: bigint; // Input USDC (atomic units)
  estimatedUsd: number; // Intermediate USD
  estimatedInrPaisa: bigint; // Final INR (in paisa)
  
  // Fees
  feesPaisa: bigint; // LP fees in paisa
  feesPercentage: number; // Fee as percentage
  
  // Quote validity
  validUntil: Date;
  expiresInSeconds: number;
  
  // Additional metadata
  metadata?: Record<string, any>;
}

/**
 * Request to execute a conversion with selected LP
 */
export interface ConversionRequest {
  // Quote reference
  quoteId: string;
  batchId: string;
  
  // USDC details
  usdcAmountAtomic: bigint;
  
  // Settlement details
  settlementAccount?: string; // Our bank account for INR credit
  
  // Reference for tracking
  internalReference: string;
}

/**
 * Response after conversion is initiated
 */
export interface ConversionResponse {
  // LP's order tracking ID
  orderId: string;
  lpProvider: LpProvider;
  
  // Amounts confirmed
  usdcAmount: bigint;
  expectedInrPaisa: bigint;
  feesPaisa: bigint;
  
  // Status
  status: ConversionStatus;
  
  // Settlement details
  estimatedSettlementTime: Date; // When INR expected
  settlementAccount: string; // Where INR will be credited
  
  // Tracking
  createdAt: Date;
  
  // Raw response
  raw?: any;
}

/**
 * Status check for ongoing conversion
 */
export interface ConversionStatusResponse {
  orderId: string;
  status: ConversionStatus;
  
  // Conversion progress
  usdcReceived?: bigint;
  usdConverted?: number;
  inrCredited?: bigint;
  
  // Settlement info
  bankReference?: string;
  bankCreditedAt?: Date;
  
  // Error details
  errorCode?: string;
  errorMessage?: string;
  
  updatedAt: Date;
}

/**
 * Webhook event from LP
 */
export interface LpWebhookEvent {
  provider: LpProvider;
  eventType: string; // 'conversion.completed', 'settlement.credited', etc.
  orderId: string;
  status: ConversionStatus;
  
  // Updated amounts
  actualInrPaisa?: bigint;
  actualUsd?: number;
  
  // Bank settlement
  bankReference?: string;
  
  timestamp: Date;
  raw: any;
}

/**
 * Base interface that all LP adapters must implement
 */
export interface LpAdapter {
  /**
   * Get provider identifier
   */
  getProvider(): LpProvider;
  
  /**
   * Get provider display name
   */
  getName(): string;
  
  /**
   * Request a quote for USDC → INR conversion
   */
  requestQuote(request: QuoteRequest): Promise<QuoteResponse>;
  
  /**
   * Execute conversion with selected quote
   */
  executeConversion(request: ConversionRequest): Promise<ConversionResponse>;
  
  /**
   * Get status of ongoing conversion
   */
  getConversionStatus(orderId: string): Promise<ConversionStatusResponse>;
  
  /**
   * Verify webhook signature
   */
  verifyWebhookSignature(payload: string, signature: string): boolean;
  
  /**
   * Parse webhook event
   */
  parseWebhookEvent(payload: any): LpWebhookEvent;
  
  /**
   * Check if provider is currently available
   */
  isAvailable(): Promise<boolean>;
}

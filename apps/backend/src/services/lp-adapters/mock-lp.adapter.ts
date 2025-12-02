/**
 * Mock Liquidity Provider Adapter
 * 
 * Simulates an OTC desk for testing the batch settlement flow
 */

import crypto from 'crypto';
import { logger } from '../../config/logger';
import {
  LpAdapter,
  LpProvider,
  QuoteRequest,
  QuoteResponse,
  ConversionRequest,
  ConversionResponse,
  ConversionStatus,
  ConversionStatusResponse,
  LpWebhookEvent,
} from './types';

export class MockLpAdapter implements LpAdapter {
  private provider: LpProvider;
  private name: string;
  private webhookSecret: string;
  
  // Simulated conversion orders
  private orders: Map<string, ConversionStatusResponse>;
  
  // Configurable rates (for testing different scenarios)
  private usdcToUsdRate: number;
  private usdToInrRate: number;
  private feePercentage: number;

  constructor(
    provider: LpProvider = LpProvider.MOCK_LP,
    name: string = 'Mock LP',
    webhookSecret: string = 'mock-webhook-secret'
  ) {
    this.provider = provider;
    this.name = name;
    this.webhookSecret = webhookSecret;
    this.orders = new Map();
    
    // Default rates (realistic for testing)
    this.usdcToUsdRate = 0.9995; // Slight discount from $1
    this.usdToInrRate = 84.5;    // Current USD/INR rate
    this.feePercentage = 0.5;    // 0.5% LP fee
  }

  getProvider(): LpProvider {
    return this.provider;
  }

  getName(): string {
    return this.name;
  }

  /**
   * Request a quote for USDC → INR conversion
   */
  async requestQuote(request: QuoteRequest): Promise<QuoteResponse> {
    try {
      logger.info('[MockLP] Quote requested', {
        batchId: request.batchId,
        usdcAmount: request.usdcAmountAtomic.toString(),
      });

      // Convert USDC to USD (6 decimals to 2 decimals)
      const usdcAsFloat = Number(request.usdcAmountAtomic) / 1e6;
      const usdAmount = usdcAsFloat * this.usdcToUsdRate;
      
      // Convert USD to INR
      const inrAmount = usdAmount * this.usdToInrRate;
      const inrPaisa = BigInt(Math.floor(inrAmount * 100)); // Convert to paisa
      
      // Calculate fees
      const feesPaisa = BigInt(Math.floor(Number(inrPaisa) * (this.feePercentage / 100)));
      const finalInrPaisa = inrPaisa - feesPaisa;
      
      // Effective rate (after fees)
      const effectiveRate = Number(finalInrPaisa) / (Number(request.usdcAmountAtomic) / 1e6) / 100;
      
      // Quote validity (default 60 seconds)
      const validitySeconds = request.validitySeconds || 60;
      const validUntil = new Date(Date.now() + validitySeconds * 1000);
      
      const quoteId = `quote_${crypto.randomBytes(8).toString('hex')}`;

      const quote: QuoteResponse = {
        quoteId,
        lpProvider: this.provider,
        lpName: this.name,
        
        usdcToUsdRate: this.usdcToUsdRate,
        usdToInrRate: this.usdToInrRate,
        effectiveInrPerUsdc: effectiveRate,
        
        usdcAmount: request.usdcAmountAtomic,
        estimatedUsd: usdAmount,
        estimatedInrPaisa: finalInrPaisa,
        
        feesPaisa,
        feesPercentage: this.feePercentage,
        
        validUntil,
        expiresInSeconds: validitySeconds,
        
        metadata: {
          mockAdapter: true,
          timestamp: new Date().toISOString(),
        },
      };

      logger.info('[MockLP] Quote generated', {
        quoteId,
        usdAmount: usdAmount.toFixed(2),
        inrAmount: (Number(finalInrPaisa) / 100).toFixed(2),
        effectiveRate: effectiveRate.toFixed(4),
      });

      return quote;
    } catch (error: any) {
      logger.error('[MockLP] Quote generation failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Execute conversion with selected quote
   */
  async executeConversion(request: ConversionRequest): Promise<ConversionResponse> {
    try {
      logger.info('[MockLP] Conversion execution requested', {
        quoteId: request.quoteId,
        batchId: request.batchId,
        usdcAmount: request.usdcAmountAtomic.toString(),
      });

      // Generate order ID
      const orderId = `order_${crypto.randomBytes(8).toString('hex')}`;
      
      // Calculate amounts (same logic as quote)
      const usdcAsFloat = Number(request.usdcAmountAtomic) / 1e6;
      const usdAmount = usdcAsFloat * this.usdcToUsdRate;
      const inrAmount = usdAmount * this.usdToInrRate;
      const inrPaisa = BigInt(Math.floor(inrAmount * 100));
      const feesPaisa = BigInt(Math.floor(Number(inrPaisa) * (this.feePercentage / 100)));
      const finalInrPaisa = inrPaisa - feesPaisa;
      
      // Simulate settlement time (3-4 days as per your requirement)
      const settlementDays = 3; // Mock: instant for testing, real: 3-4 days
      const estimatedSettlement = new Date(Date.now() + settlementDays * 24 * 60 * 60 * 1000);
      
      // Create conversion status record
      const statusRecord: ConversionStatusResponse = {
        orderId,
        status: ConversionStatus.PENDING,
        usdcReceived: request.usdcAmountAtomic,
        updatedAt: new Date(),
      };
      
      this.orders.set(orderId, statusRecord);

      const response: ConversionResponse = {
        orderId,
        lpProvider: this.provider,
        usdcAmount: request.usdcAmountAtomic,
        expectedInrPaisa: finalInrPaisa,
        feesPaisa,
        status: ConversionStatus.PENDING,
        estimatedSettlementTime: estimatedSettlement,
        settlementAccount: request.settlementAccount || 'MOCK_ACCOUNT_123',
        createdAt: new Date(),
        raw: {
          mockAdapter: true,
          internalReference: request.internalReference,
        },
      };

      logger.info('[MockLP] Conversion order created', {
        orderId,
        expectedInr: (Number(finalInrPaisa) / 100).toFixed(2),
        estimatedSettlement: estimatedSettlement.toISOString(),
      });

      // Simulate automatic settlement after a delay (for testing)
      this.simulateSettlement(orderId, finalInrPaisa);

      return response;
    } catch (error: any) {
      logger.error('[MockLP] Conversion execution failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Get status of ongoing conversion
   */
  async getConversionStatus(orderId: string): Promise<ConversionStatusResponse> {
    const status = this.orders.get(orderId);
    
    if (!status) {
      throw new Error(`Order not found: ${orderId}`);
    }
    
    logger.debug('[MockLP] Status check', { orderId, status: status.status });
    
    return status;
  }

  /**
   * Verify webhook signature (mock implementation)
   */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    const expectedSignature = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(payload)
      .digest('hex');
    
    return signature === expectedSignature;
  }

  /**
   * Parse webhook event
   */
  parseWebhookEvent(payload: any): LpWebhookEvent {
    return {
      provider: this.provider,
      eventType: payload.event || 'conversion.updated',
      orderId: payload.orderId,
      status: payload.status as ConversionStatus,
      actualInrPaisa: payload.actualInrPaisa ? BigInt(payload.actualInrPaisa) : undefined,
      actualUsd: payload.actualUsd,
      bankReference: payload.bankReference,
      timestamp: new Date(payload.timestamp || Date.now()),
      raw: payload,
    };
  }

  /**
   * Check if provider is available
   */
  async isAvailable(): Promise<boolean> {
    // Mock LP is always available
    return true;
  }

  /**
   * Configure rates (for testing different scenarios)
   */
  setRates(usdcToUsd: number, usdToInr: number, feePercentage: number): void {
    this.usdcToUsdRate = usdcToUsd;
    this.usdToInrRate = usdToInr;
    this.feePercentage = feePercentage;
    
    logger.info('[MockLP] Rates updated', {
      usdcToUsd,
      usdToInr,
      feePercentage,
    });
  }

  /**
   * Simulate settlement process (for testing)
   * In production, this happens via LP webhooks over 3-4 days
   */
  private simulateSettlement(orderId: string, finalInrPaisa: bigint): void {
    // Simulate instant settlement for testing
    // In production, this would take 3-4 days
    setTimeout(() => {
      const status = this.orders.get(orderId);
      if (status) {
        // Step 1: USD received (after 10 seconds)
        status.status = ConversionStatus.USD_RECEIVED;
        status.usdConverted = Number(status.usdcReceived!) / 1e6 * this.usdcToUsdRate;
        status.updatedAt = new Date();
        logger.info('[MockLP] USD received', { orderId, usdAmount: status.usdConverted });
        
        setTimeout(() => {
          // Step 2: INR converting (after 20 seconds)
          status.status = ConversionStatus.INR_CONVERTING;
          status.updatedAt = new Date();
          logger.info('[MockLP] INR conversion in progress', { orderId });
          
          setTimeout(() => {
            // Step 3: INR credited (after 30 seconds)
            status.status = ConversionStatus.INR_CREDITED;
            status.inrCredited = finalInrPaisa;
            status.bankReference = `MOCK_TXN_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
            status.bankCreditedAt = new Date();
            status.updatedAt = new Date();
            
            logger.info('[MockLP] INR credited', {
              orderId,
              inrAmount: (Number(finalInrPaisa) / 100).toFixed(2),
              bankReference: status.bankReference,
            });
          }, 10000); // 10 seconds
        }, 10000); // 10 seconds
      }
    }, 10000); // 10 seconds
  }

  /**
   * Manually trigger settlement (for testing)
   */
  async triggerManualSettlement(orderId: string): Promise<void> {
    const status = this.orders.get(orderId);
    if (status && status.status === ConversionStatus.PENDING) {
      status.status = ConversionStatus.INR_CREDITED;
      status.inrCredited = status.usdcReceived ? 
        BigInt(Math.floor(Number(status.usdcReceived) / 1e6 * this.usdcToUsdRate * this.usdToInrRate * 100 * 0.995)) : 
        BigInt(0);
      status.bankReference = `MANUAL_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      status.bankCreditedAt = new Date();
      status.updatedAt = new Date();
      
      logger.info('[MockLP] Manual settlement triggered', { orderId });
    }
  }
}

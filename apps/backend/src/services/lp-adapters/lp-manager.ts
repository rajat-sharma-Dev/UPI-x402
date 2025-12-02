/**
 * Liquidity Provider Manager
 * 
 * Manages multiple LP adapters and handles quote aggregation
 */

import { logger } from '../../config/logger';
import { MockLpAdapter } from './mock-lp.adapter';
import {
  LpAdapter,
  LpProvider,
  QuoteRequest,
  QuoteResponse,
  ConversionRequest,
  ConversionResponse,
  ConversionStatusResponse,
} from './types';

export class LpManager {
  private adapters: Map<LpProvider, LpAdapter>;

  constructor() {
    this.adapters = new Map();
    
    this.initializeAdapters();
  }

  /**
   * Initialize all configured LP adapters
   */
  private initializeAdapters(): void {
    logger.info('[LpManager] Initializing LP adapters...');

    // TODO: Add real LP adapters based on environment variables
    // For now, add mock adapters for testing
    
    // Mock LP 1 (default)
    const mockLp1 = new MockLpAdapter(LpProvider.MOCK_LP, 'Mock LP Primary', 'secret-1');
    mockLp1.setRates(0.9995, 84.5, 0.5); // USDC→USD, USD→INR, fee%
    this.adapters.set(LpProvider.MOCK_LP, mockLp1);
    
    // Mock LP 2 (competitive rates)
    const mockLp2 = new MockLpAdapter(LpProvider.OTC_DESK_1, 'Mock OTC Desk 1', 'secret-2');
    mockLp2.setRates(0.9997, 84.6, 0.4); // Slightly better rates
    this.adapters.set(LpProvider.OTC_DESK_1, mockLp2);
    
    // Mock LP 3 (higher fees but faster)
    const mockLp3 = new MockLpAdapter(LpProvider.OTC_DESK_2, 'Mock OTC Desk 2', 'secret-3');
    mockLp3.setRates(0.9993, 84.4, 0.7); // Higher fees
    this.adapters.set(LpProvider.OTC_DESK_2, mockLp3);

    logger.info('[LpManager] LP adapters initialized', {
      count: this.adapters.size,
      providers: Array.from(this.adapters.keys()),
    });
  }

  /**
   * Request quotes from all available LPs
   */
  async requestQuotes(request: QuoteRequest): Promise<QuoteResponse[]> {
    logger.info('[LpManager] Requesting quotes from all LPs', {
      batchId: request.batchId,
      usdcAmount: request.usdcAmountAtomic.toString(),
    });

    const quotePromises: Promise<QuoteResponse>[] = [];

    // Request quotes from all adapters in parallel
    for (const [provider, adapter] of this.adapters) {
      const quotePromise = adapter.requestQuote(request).catch((error) => {
        logger.error('[LpManager] Quote request failed', {
          provider,
          error: error.message,
        });
        return null; // Return null for failed quotes
      });
      
      quotePromises.push(quotePromise as Promise<QuoteResponse>);
    }

    const results = await Promise.all(quotePromises);
    const validQuotes = results.filter((quote): quote is QuoteResponse => quote !== null);

    logger.info('[LpManager] Quotes received', {
      total: validQuotes.length,
      providers: validQuotes.map(q => q.lpProvider),
    });

    return validQuotes;
  }

  /**
   * Select best quote (highest INR output)
   */
  selectBestQuote(quotes: QuoteResponse[]): QuoteResponse | null {
    if (quotes.length === 0) {
      logger.warn('[LpManager] No quotes available to select');
      return null;
    }

    // Sort by estimated INR (descending)
    const sortedQuotes = [...quotes].sort((a, b) => {
      const aInr = Number(a.estimatedInrPaisa);
      const bInr = Number(b.estimatedInrPaisa);
      return bInr - aInr; // Highest first
    });

    const bestQuote = sortedQuotes[0];

    logger.info('[LpManager] Best quote selected', {
      provider: bestQuote.lpProvider,
      lpName: bestQuote.lpName,
      estimatedInr: (Number(bestQuote.estimatedInrPaisa) / 100).toFixed(2),
      effectiveRate: bestQuote.effectiveInrPerUsdc.toFixed(4),
    });

    // Log comparison
    if (sortedQuotes.length > 1) {
      const comparison = sortedQuotes.map(q => ({
        provider: q.lpProvider,
        inr: (Number(q.estimatedInrPaisa) / 100).toFixed(2),
        rate: q.effectiveInrPerUsdc.toFixed(4),
        fees: (Number(q.feesPaisa) / 100).toFixed(2),
      }));
      
      logger.debug('[LpManager] Quote comparison', { quotes: comparison });
    }

    return bestQuote;
  }

  /**
   * Execute conversion with specific LP
   */
  async executeConversion(
    provider: LpProvider,
    request: ConversionRequest
  ): Promise<ConversionResponse> {
    const adapter = this.adapters.get(provider);

    if (!adapter) {
      throw new Error(`LP adapter not found: ${provider}`);
    }

    logger.info('[LpManager] Executing conversion', {
      provider,
      batchId: request.batchId,
      quoteId: request.quoteId,
    });

    return await adapter.executeConversion(request);
  }

  /**
   * Get conversion status from specific LP
   */
  async getConversionStatus(
    provider: LpProvider,
    orderId: string
  ): Promise<ConversionStatusResponse> {
    const adapter = this.adapters.get(provider);

    if (!adapter) {
      throw new Error(`LP adapter not found: ${provider}`);
    }

    return await adapter.getConversionStatus(orderId);
  }

  /**
   * Verify webhook from specific LP
   */
  verifyWebhook(
    provider: LpProvider,
    payload: string,
    signature: string
  ): boolean {
    const adapter = this.adapters.get(provider);

    if (!adapter) {
      logger.warn('[LpManager] Webhook verification failed: unknown provider', { provider });
      return false;
    }

    return adapter.verifyWebhookSignature(payload, signature);
  }

  /**
   * Parse webhook from specific LP
   */
  parseWebhook(provider: LpProvider, payload: any): any {
    const adapter = this.adapters.get(provider);

    if (!adapter) {
      throw new Error(`LP adapter not found: ${provider}`);
    }

    return adapter.parseWebhookEvent(payload);
  }

  /**
   * Get list of available LP providers
   */
  getAvailableProviders(): LpProvider[] {
    return Array.from(this.adapters.keys());
  }

  /**
   * Check if a provider is available
   */
  isProviderAvailable(provider: LpProvider): boolean {
    return this.adapters.has(provider);
  }

  /**
   * Get adapter instance (for advanced use cases)
   */
  getAdapter(provider: LpProvider): LpAdapter | undefined {
    return this.adapters.get(provider);
  }
}

// Singleton instance
export const lpManager = new LpManager();

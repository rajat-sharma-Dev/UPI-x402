/**
 * PSP Manager
 * 
 * Manages multiple PSP adapters and routes payouts to the appropriate provider
 */

import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { RazorpayAdapter } from './razorpay.adapter';
import { StripeAdapter } from './stripe.adapter';
import {
  PSPAdapter,
  PSPProvider,
  PayoutRequest,
  PayoutResponse,
  PayoutStatusResponse,
} from './types';

export class PSPManager {
  private adapters: Map<PSPProvider, PSPAdapter>;
  private defaultProvider: PSPProvider;

  constructor() {
    this.adapters = new Map();
    this.defaultProvider = PSPProvider.RAZORPAY; // Default to Razorpay for Indian market

    this.initializeAdapters();
  }

  /**
   * Initialize all configured PSP adapters
   */
  private initializeAdapters(): void {
    // Initialize Razorpay if credentials provided
    if (env.PSP_RAZORPAY_KEY_ID && env.PSP_RAZORPAY_KEY_SECRET) {
      const razorpay = new RazorpayAdapter(
        env.PSP_RAZORPAY_KEY_ID,
        env.PSP_RAZORPAY_KEY_SECRET,
        env.PSP_RAZORPAY_WEBHOOK_SECRET || '',
        'TODO_RAZORPAY_ACCOUNT_NUMBER' // TODO: Add to env vars
      );
      this.adapters.set(PSPProvider.RAZORPAY, razorpay);
      logger.info('Razorpay adapter registered');
    }

    // Initialize Stripe if credentials provided
    if (env.PSP_STRIPE_SECRET_KEY) {
      const stripe = new StripeAdapter(
        env.PSP_STRIPE_SECRET_KEY,
        env.PSP_STRIPE_WEBHOOK_SECRET || ''
      );
      this.adapters.set(PSPProvider.STRIPE, stripe);
      logger.info('Stripe adapter registered');
    }

    if (this.adapters.size === 0) {
      logger.warn('No PSP adapters configured - payouts will fail');
    }
  }

  /**
   * Create a payout using specified or default provider
   */
  async createPayout(
    request: PayoutRequest,
    provider?: PSPProvider
  ): Promise<PayoutResponse> {
    const selectedProvider = provider || this.defaultProvider;
    const adapter = this.adapters.get(selectedProvider);

    if (!adapter) {
      logger.error('PSP adapter not found', { provider: selectedProvider });
      throw new Error(`PSP adapter not configured: ${selectedProvider}`);
    }

    logger.info('Creating payout', {
      provider: selectedProvider,
      referenceId: request.referenceId,
      amountPaisa: request.amountPaisa,
    });

    return adapter.createPayout(request);
  }

  /**
   * Get payout status from specified provider
   */
  async getPayoutStatus(
    payoutId: string,
    provider: PSPProvider
  ): Promise<PayoutStatusResponse> {
    const adapter = this.adapters.get(provider);

    if (!adapter) {
      throw new Error(`PSP adapter not configured: ${provider}`);
    }

    return adapter.getPayoutStatus(payoutId);
  }

  /**
   * Verify webhook signature
   */
  verifyWebhook(
    provider: PSPProvider,
    payload: string,
    signature: string
  ): boolean {
    const adapter = this.adapters.get(provider);

    if (!adapter) {
      logger.error('PSP adapter not found for webhook verification', { provider });
      return false;
    }

    return adapter.verifyWebhookSignature(payload, signature);
  }

  /**
   * Parse webhook event
   */
  parseWebhook(provider: PSPProvider, payload: any) {
    const adapter = this.adapters.get(provider);

    if (!adapter) {
      throw new Error(`PSP adapter not configured: ${provider}`);
    }

    return adapter.parseWebhookEvent(payload);
  }

  /**
   * Get list of available providers
   */
  getAvailableProviders(): PSPProvider[] {
    return Array.from(this.adapters.keys());
  }

  /**
   * Check if a provider is available
   */
  isProviderAvailable(provider: PSPProvider): boolean {
    return this.adapters.has(provider);
  }
}

// Singleton instance
export const pspManager = new PSPManager();

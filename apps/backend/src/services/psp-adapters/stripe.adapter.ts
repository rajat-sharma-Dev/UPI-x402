/**
 * Stripe PSP Adapter
 * 
 * Integrates with Stripe Payouts API for bank transfers
 * Documentation: https://stripe.com/docs/payouts
 */

import Stripe from 'stripe';
import { logger } from '../../config/logger';
import {
  PSPAdapter,
  PSPProvider,
  PayoutRequest,
  PayoutResponse,
  PayoutStatus,
  PayoutStatusResponse,
  WebhookEvent,
} from './types';

export class StripeAdapter implements PSPAdapter {
  private stripe: Stripe;
  private webhookSecret: string;

  constructor(secretKey: string, webhookSecret: string) {
    this.webhookSecret = webhookSecret;
    
    this.stripe = new Stripe(secretKey, {
      apiVersion: '2025-11-17.clover',
      typescript: true,
    });

    logger.info('Stripe adapter initialized', {
      keyPrefix: secretKey.slice(0, 10) + '...',
    });
  }

  getProvider(): PSPProvider {
    return PSPProvider.STRIPE;
  }

  /**
   * Create a payout to bank account
   */
  async createPayout(request: PayoutRequest): Promise<PayoutResponse> {
    try {
      logger.info('Creating Stripe payout', {
        referenceId: request.referenceId,
        amountPaisa: request.amountPaisa,
      });

      // Stripe expects amount in smallest currency unit (paisa for INR)
      const payout = await this.stripe.payouts.create({
        amount: request.amountPaisa,
        currency: 'inr',
        description: request.description || 'USDC to INR payment',
        metadata: {
          reference_id: request.referenceId,
          payee_identifier: request.payeeIdentifier,
          ...request.metadata,
        },
      });

      logger.info('Stripe payout created', {
        payoutId: payout.id,
        referenceId: request.referenceId,
        status: payout.status,
      });

      return this.mapToPayoutResponse(payout, request.referenceId);
    } catch (error: any) {
      logger.error('Stripe payout creation failed', {
        error: error.message,
        type: error.type,
        code: error.code,
      });

      return {
        payoutId: '',
        referenceId: request.referenceId,
        status: PayoutStatus.FAILED,
        amountPaisa: request.amountPaisa,
        createdAt: new Date(),
        errorCode: error.code || 'UNKNOWN_ERROR',
        errorMessage: error.message,
        raw: error,
      };
    }
  }

  /**
   * Get payout status
   */
  async getPayoutStatus(payoutId: string): Promise<PayoutStatusResponse> {
    try {
      const payout = await this.stripe.payouts.retrieve(payoutId);

      return {
        payoutId: payout.id,
        status: this.mapStatus(payout.status),
        processedAt: payout.arrival_date ? new Date(payout.arrival_date * 1000) : undefined,
        errorCode: payout.failure_code || undefined,
        errorMessage: payout.failure_message || undefined,
      };
    } catch (error: any) {
      logger.error('Failed to get Stripe payout status', {
        payoutId,
        error: error.message,
      });

      return {
        payoutId,
        status: PayoutStatus.FAILED,
        errorMessage: error.message,
      };
    }
  }

  /**
   * Verify webhook signature using Stripe's library
   */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    try {
      this.stripe.webhooks.constructEvent(payload, signature, this.webhookSecret);
      return true;
    } catch (error) {
      logger.warn('Stripe webhook signature verification failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  }

  /**
   * Parse webhook event
   */
  parseWebhookEvent(payload: any): WebhookEvent {
    const event = payload;
    const payout = event.data.object as Stripe.Payout;

    return {
      provider: PSPProvider.STRIPE,
      eventType: event.type,
      payoutId: payout.id,
      status: this.mapStatus(payout.status),
      timestamp: new Date(event.created * 1000),
      raw: payload,
    };
  }

  /**
   * Helper: Map Stripe status to our status
   */
  private mapStatus(stripeStatus: string): PayoutStatus {
    const statusMap: Record<string, PayoutStatus> = {
      pending: PayoutStatus.PENDING,
      in_transit: PayoutStatus.PROCESSING,
      paid: PayoutStatus.PROCESSED,
      failed: PayoutStatus.FAILED,
      canceled: PayoutStatus.FAILED,
    };

    return statusMap[stripeStatus] || PayoutStatus.FAILED;
  }

  /**
   * Helper: Map Stripe response to our format
   */
  private mapToPayoutResponse(payout: Stripe.Payout, referenceId: string): PayoutResponse {
    return {
      payoutId: payout.id,
      referenceId,
      status: this.mapStatus(payout.status),
      amountPaisa: payout.amount,
      feesPaisa: 0, // Stripe doesn't charge fees on payouts, but may have platform fees
      createdAt: new Date(payout.created * 1000),
      processedAt: payout.arrival_date ? new Date(payout.arrival_date * 1000) : undefined,
      errorCode: payout.failure_code || undefined,
      errorMessage: payout.failure_message || undefined,
      raw: payout,
    };
  }
}

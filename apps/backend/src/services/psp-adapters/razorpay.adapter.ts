/**
 * Razorpay PSP Adapter
 * 
 * Handles payouts via Razorpay Payouts API
 * https://razorpay.com/docs/payouts/
 */

import axios from 'axios';
import crypto from 'crypto';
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

export class RazorpayAdapter implements PSPAdapter {
  private apiKey: string;
  private apiSecret: string;
  private webhookSecret: string;
  private baseURL: string;
  private accountNumber: string; // Razorpay payout account

  constructor(
    apiKey: string,
    apiSecret: string,
    webhookSecret: string,
    accountNumber: string
  ) {
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.webhookSecret = webhookSecret;
    this.accountNumber = accountNumber;
    this.baseURL = 'https://api.razorpay.com/v1';
  }

  getProvider(): PSPProvider {
    return PSPProvider.RAZORPAY;
  }

  /**
   * Create a payout via Razorpay
   */
  async createPayout(request: PayoutRequest): Promise<PayoutResponse> {
    try {
      logger.info('[RazorpayAdapter] Creating payout', {
        referenceId: request.referenceId,
        amountPaisa: request.amountPaisa,
      });

      const payload = {
        account_number: this.accountNumber,
        amount: request.amountPaisa, // Razorpay expects paisa
        currency: 'INR',
        mode: this.inferPayoutMode(request.payeeIdentifier),
        purpose: 'payout',
        fund_account: {
          account_type: this.getAccountType(request.payeeIdentifier),
          contact: {
            name: request.payeeName || 'Customer',
            type: 'customer',
          },
          vpa: this.isUPI(request.payeeIdentifier)
            ? request.payeeIdentifier
            : undefined,
          bank_account: !this.isUPI(request.payeeIdentifier)
            ? {
                name: request.payeeName || 'Customer',
                ifsc: request.metadata?.ifsc || 'DEFAULT',
                account_number: request.payeeIdentifier,
              }
            : undefined,
        },
        queue_if_low_balance: true,
        reference_id: request.referenceId,
        narration: request.description || 'Instant payout',
      };

      const response = await axios.post(
        `${this.baseURL}/payouts`,
        payload,
        {
          auth: {
            username: this.apiKey,
            password: this.apiSecret,
          },
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      const data = response.data;

      return {
        payoutId: data.id,
        referenceId: request.referenceId,
        status: this.mapStatus(data.status),
        amountPaisa: data.amount,
        feesPaisa: data.fees,
        createdAt: new Date(data.created_at * 1000),
        processedAt: data.processed_at
          ? new Date(data.processed_at * 1000)
          : undefined,
        raw: data,
      };
    } catch (error: any) {
      logger.error('[RazorpayAdapter] Payout creation failed', {
        error: error.message,
        response: error.response?.data,
      });

      // Return a failed response instead of throwing
      return {
        payoutId: '',
        referenceId: request.referenceId,
        status: PayoutStatus.FAILED,
        amountPaisa: request.amountPaisa,
        createdAt: new Date(),
        errorCode: error.response?.data?.error?.code || 'UNKNOWN',
        errorMessage:
          error.response?.data?.error?.description || error.message,
        raw: error.response?.data,
      };
    }
  }

  /**
   * Get payout status
   */
  async getPayoutStatus(payoutId: string): Promise<PayoutStatusResponse> {
    try {
      const response = await axios.get(
        `${this.baseURL}/payouts/${payoutId}`,
        {
          auth: {
            username: this.apiKey,
            password: this.apiSecret,
          },
        }
      );

      const data = response.data;

      return {
        payoutId: data.id,
        status: this.mapStatus(data.status),
        processedAt: data.processed_at
          ? new Date(data.processed_at * 1000)
          : undefined,
        errorCode: data.failure_reason,
        errorMessage: data.status_details?.description,
      };
    } catch (error: any) {
      logger.error('[RazorpayAdapter] Status fetch failed', {
        payoutId,
        error: error.message,
      });

      return {
        payoutId,
        status: PayoutStatus.FAILED,
        errorCode: 'FETCH_ERROR',
        errorMessage: error.message,
      };
    }
  }

  /**
   * Verify webhook signature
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
  parseWebhookEvent(payload: any): WebhookEvent {
    const event = payload.event;
    const payoutData = payload.payload?.payout?.entity || {};

    return {
      provider: PSPProvider.RAZORPAY,
      eventType: event,
      payoutId: payoutData.id,
      status: this.mapStatus(payoutData.status),
      timestamp: new Date(payoutData.created_at * 1000),
      raw: payload,
    };
  }

  /**
   * Map Razorpay status to our PayoutStatus
   */
  private mapStatus(razorpayStatus: string): PayoutStatus {
    const statusMap: Record<string, PayoutStatus> = {
      queued: PayoutStatus.PENDING,
      pending: PayoutStatus.PENDING,
      processing: PayoutStatus.PROCESSING,
      processed: PayoutStatus.PROCESSED,
      reversed: PayoutStatus.REVERSED,
      rejected: PayoutStatus.FAILED,
      cancelled: PayoutStatus.FAILED,
    };

    return statusMap[razorpayStatus] || PayoutStatus.FAILED;
  }

  /**
   * Determine if payee identifier is a UPI ID
   */
  private isUPI(identifier: string): boolean {
    return identifier.includes('@');
  }

  /**
   * Get account type (vpa for UPI, bank_account otherwise)
   */
  private getAccountType(identifier: string): string {
    return this.isUPI(identifier) ? 'vpa' : 'bank_account';
  }

  /**
   * Infer payout mode (UPI, IMPS, NEFT, RTGS)
   */
  private inferPayoutMode(identifier: string): string {
    return this.isUPI(identifier) ? 'UPI' : 'IMPS';
  }
}

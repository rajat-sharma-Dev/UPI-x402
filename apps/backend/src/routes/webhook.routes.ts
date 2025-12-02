/**
 * PSP Webhook Routes
 * 
 * Handles webhook callbacks from Payment Service Providers
 */

import { Router, Request, Response } from 'express';
import { logger } from '../config/logger';
import { prisma } from '../config/database';
import { pspManager } from '../services/psp-adapters';
import { PSPProvider, PayoutStatus } from '../services/psp-adapters/types';
import { batchSettlement } from '../services/batch-settlement';
import { lpManager } from '../services/lp-adapters';
import { LpProvider, ConversionStatus } from '../services/lp-adapters/types';

const router = Router();

/**
 * Razorpay webhook endpoint
 * POST /api/v1/webhooks/razorpay
 */
router.post('/razorpay', async (req: Request, res: Response) => {
  try {
    const signature = req.headers['x-razorpay-signature'] as string;
    const payload = JSON.stringify(req.body);

    // Verify webhook signature
    const isValid = pspManager.verifyWebhook(
      PSPProvider.RAZORPAY,
      payload,
      signature
    );

    if (!isValid) {
      logger.warn('[Webhook] Razorpay signature verification failed');
      return res.status(401).json({ error: 'Invalid signature' });
    }

    // Parse webhook event
    const event = pspManager.parseWebhook(PSPProvider.RAZORPAY, req.body);

    logger.info('[Webhook] Razorpay event received', {
      eventType: event.eventType,
      payoutId: event.payoutId,
      status: event.status,
    });

    // Update vault ledger entry with payout status
    await updatePayoutStatus(event.payoutId, event.status);

    return res.status(200).json({ received: true });
  } catch (error) {
    logger.error('[Webhook] Razorpay webhook processing failed', { error });
    return res.status(500).json({ error: 'Webhook processing failed' });
  }
});

/**
 * Stripe webhook endpoint
 * POST /api/v1/webhooks/stripe
 */
router.post('/stripe', async (req: Request, res: Response) => {
  try {
    const signature = req.headers['stripe-signature'] as string;
    const payload = JSON.stringify(req.body);

    // Verify webhook signature
    const isValid = pspManager.verifyWebhook(
      PSPProvider.STRIPE,
      payload,
      signature
    );

    if (!isValid) {
      logger.warn('[Webhook] Stripe signature verification failed');
      return res.status(401).json({ error: 'Invalid signature' });
    }

    // Parse webhook event
    const event = pspManager.parseWebhook(PSPProvider.STRIPE, req.body);

    logger.info('[Webhook] Stripe event received', {
      eventType: event.eventType,
      payoutId: event.payoutId,
      status: event.status,
    });

    // Update vault ledger entry with payout status
    await updatePayoutStatus(event.payoutId, event.status);

    return res.status(200).json({ received: true });
  } catch (error) {
    logger.error('[Webhook] Stripe webhook processing failed', { error });
    return res.status(500).json({ error: 'Webhook processing failed' });
  }
});

/**
 * LP webhook endpoint (generic for all LP providers)
 * POST /api/v1/webhooks/lp/:provider
 */
router.post('/lp/:provider', async (req: Request, res: Response) => {
  try {
    const { provider } = req.params;
    const signature = req.headers['x-lp-signature'] as string;
    const payload = JSON.stringify(req.body);

    // Convert provider string to LpProvider enum
    const lpProvider = provider.toUpperCase() as LpProvider;

    // Verify webhook signature
    const isValid = lpManager.verifyWebhook(lpProvider, payload, signature);

    if (!isValid) {
      logger.warn('[Webhook] LP signature verification failed', { provider });
      return res.status(401).json({ error: 'Invalid signature' });
    }

    // Parse webhook event
    const event = lpManager.parseWebhook(lpProvider, req.body);

    logger.info('[Webhook] LP event received', {
      provider,
      eventType: event.eventType,
      orderId: event.orderId,
      status: event.status,
    });

    // Update settlement status
    await batchSettlement.updateSettlementStatus(
      provider.toUpperCase(),
      event.orderId,
      event.status as ConversionStatus,
      event.actualInrPaisa,
      event.bankReference
    );

    return res.status(200).json({ received: true });
  } catch (error) {
    logger.error('[Webhook] LP webhook processing failed', { error });
    return res.status(500).json({ error: 'Webhook processing failed' });
  }
});

/**
 * Helper: Update payout status in database
 */
async function updatePayoutStatus(
  payoutId: string,
  status: PayoutStatus
): Promise<void> {
  try {
    // Find vault entry by PSP payout ID
    const vaultEntry = await prisma.vaultLedgerEntry.findFirst({
      where: { pspPayoutId: payoutId },
    });

    if (!vaultEntry) {
      logger.warn('[Webhook] Vault entry not found for payout', { payoutId });
      return;
    }

    // Map PayoutStatus to VaultLedgerStatus
    let vaultStatus: string;
    if (status === PayoutStatus.PROCESSED) {
      vaultStatus = 'PAID_OUT';
    } else if (status === PayoutStatus.PROCESSING) {
      vaultStatus = 'PROCESSING';
    } else if (status === PayoutStatus.FAILED) {
      vaultStatus = 'FAILED';
    } else {
      vaultStatus = vaultEntry.status; // Keep existing status
    }

    // Update vault entry
    await prisma.vaultLedgerEntry.update({
      where: { id: vaultEntry.id },
      data: {
        status: vaultStatus,
        updatedAt: new Date(),
      },
    });

    logger.info('[Webhook] Vault entry updated', {
      payoutId,
      vaultEntryId: vaultEntry.id,
      newStatus: vaultStatus,
    });
  } catch (error) {
    logger.error('[Webhook] Failed to update vault entry', { error, payoutId });
    throw error;
  }
}

export default router;

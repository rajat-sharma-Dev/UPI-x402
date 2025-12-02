import { prisma } from '../../config/database';
import { logger } from '../../config/logger';
import { PaymentStatus, SettlementStatus } from '@usdc-inr/shared';
import { pspManager } from '../psp-adapters';
import { PayoutStatus } from '../psp-adapters/types';

/**
 * VaultService - Manages instant INR credits backed by LP vault
 * Phase 2: Implements instant crediting logic
 * Phase 3: PSP payout integration ✅
 */
export class VaultService {
  // Mock exchange rate - in production, fetch from live pricing service
  private readonly MOCK_USDC_INR_RATE = 84.5;
  
  // Enable/disable automatic payouts
  private readonly AUTO_PAYOUT_ENABLED = true;

  /**
   * Convert USDC to INR
   * @param usdcAmount USDC amount in atomic units (6 decimals)
   * @param exchangeRate USDC/INR exchange rate
   * @returns INR amount in paisa (100 paisa = 1 INR)
   */
  private convertUSDCToINR(usdcAmount: bigint, exchangeRate: number): bigint {
    // USDC has 6 decimals, so 1 USDC = 1000000 atomic units
    // INR in paisa: 1 INR = 100 paisa
    // Formula: (USDC_amount / 10^6) * exchange_rate * 100
    const usdcInDollars = Number(usdcAmount) / 1_000_000;
    const inrRupees = usdcInDollars * exchangeRate;
    const inrPaisa = Math.floor(inrRupees * 100);
    return BigInt(inrPaisa);
  }

  /**
   * Credit instant INR to user based on USDC payment
   */
  async creditInstantINR(paymentId: string): Promise<void> {
    try {
      logger.info(`Processing instant credit for payment ${paymentId}`);

      // Fetch payment record
      const payment = await prisma.payment.findUnique({
        where: { id: paymentId },
        include: { vaultEntry: true },
      });

      if (!payment) {
        throw new Error(`Payment ${paymentId} not found`);
      }

      if (payment.vaultEntry) {
        logger.warn(`Payment ${paymentId} already has vault entry, skipping`);
        return;
      }

      if (payment.status !== PaymentStatus.PENDING) {
        logger.warn(`Payment ${paymentId} status is ${payment.status}, expected PENDING`);
        return;
      }

      // Convert USDC to INR
      const usdcAmount = BigInt(payment.amountUSDC);
      const inrPaisa = this.convertUSDCToINR(usdcAmount, this.MOCK_USDC_INR_RATE);

      logger.info(`Converting ${usdcAmount} USDC to ${inrPaisa} paisa (${Number(inrPaisa) / 100} INR)`, {
        rate: this.MOCK_USDC_INR_RATE,
      });

      // Create vault entry in transaction
      await prisma.$transaction(async (tx) => {
        // Create VaultLedgerEntry
        const vaultEntry = await tx.vaultLedgerEntry.create({
          data: {
            paymentId: payment.id,
            payeeIdentifier: payment.payer, // Using payer address as payee for now
            amountINR: inrPaisa,
            amountUSDC: payment.amountUSDC,
            exchangeRate: this.MOCK_USDC_INR_RATE,
            status: SettlementStatus.CREDITED,
            creditedAt: new Date(),
          },
        });

        // Update payment status
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: PaymentStatus.VERIFIED,
          },
        });

        logger.info(`✅ Instant credit successful`, {
          paymentId: payment.id,
          vaultEntryId: vaultEntry.id,
          amountINR: inrPaisa.toString(),
        });
      });

      // TODO Phase 3: Trigger PSP payout
      // await this.triggerPayout(paymentId);
      
      // Phase 3: Trigger automatic PSP payout if enabled
      if (this.AUTO_PAYOUT_ENABLED && pspManager.getAvailableProviders().length > 0) {
        // Trigger payout asynchronously (don't wait)
        this.triggerPayout(paymentId).catch((err: Error) => {
          logger.error('Payout trigger failed', {
            paymentId,
            error: err.message,
          });
        });
      }
    } catch (error) {
      logger.error(`Error crediting instant INR for payment ${paymentId}:`, error);
      
      // Update payment status to FAILED
      await prisma.payment
        .update({
          where: { id: paymentId },
          data: { status: PaymentStatus.FAILED },
        })
        .catch((err) => logger.error('Failed to update payment status:', err));

      throw error;
    }
  }

  /**
   * Get vault entry for a payment
   */
  async getVaultEntry(paymentId: string) {
    return prisma.vaultLedgerEntry.findUnique({
      where: { paymentId },
      include: { payment: true },
    });
  }

  /**
   * Get vault statistics
   */
  async getVaultStats() {
    const [totalCredited, totalPaidOut, pendingPayouts] = await Promise.all([
      // Total credited to vault
      prisma.vaultLedgerEntry.aggregate({
        where: { status: { in: [SettlementStatus.CREDITED, SettlementStatus.PAID_OUT] } },
        _sum: { amountINR: true },
      }),
      // Total paid out
      prisma.vaultLedgerEntry.aggregate({
        where: { status: SettlementStatus.PAID_OUT },
        _sum: { amountINR: true },
      }),
      // Pending payouts
      prisma.vaultLedgerEntry.count({
        where: { status: SettlementStatus.CREDITED },
      }),
    ]);

    const totalCreditedBigInt = totalCredited._sum.amountINR || 0n;
    const totalPaidOutBigInt = totalPaidOut._sum.amountINR || 0n;
    const vaultBalance = totalCreditedBigInt - totalPaidOutBigInt;

    return {
      totalCredited: totalCreditedBigInt.toString(),
      totalPaidOut: totalPaidOutBigInt.toString(),
      vaultBalance: vaultBalance.toString(),
      pendingPayouts,
    };
  }

  /**
   * Phase 3: Trigger PSP payout for a vault entry
   */
  async triggerPayout(paymentId: string): Promise<void> {
    try {
      logger.info('Triggering PSP payout', { paymentId });

      // Get vault entry
      const vaultEntry = await prisma.vaultLedgerEntry.findUnique({
        where: { paymentId },
        include: { payment: true },
      });

      if (!vaultEntry) {
        throw new Error(`Vault entry not found for payment ${paymentId}`);
      }

      if (vaultEntry.status !== SettlementStatus.CREDITED) {
        logger.warn('Vault entry not in CREDITED status, skipping payout', {
          paymentId,
          status: vaultEntry.status,
        });
        return;
      }

      // Create payout request
      const payoutRequest = {
        referenceId: vaultEntry.id,
        payeeIdentifier: vaultEntry.payeeIdentifier,
        payeeName: vaultEntry.payeeName || undefined,
        amountPaisa: Number(vaultEntry.amountINR),
        description: `Payment ${vaultEntry.payment.paymentReference}`,
        metadata: {
          paymentId,
          paymentReference: vaultEntry.payment.paymentReference,
        },
      };

      // Create payout via PSP
      const payoutResponse = await pspManager.createPayout(payoutRequest);

      // Update vault entry with PSP details
      await prisma.vaultLedgerEntry.update({
        where: { id: vaultEntry.id },
        data: {
          pspProvider: payoutResponse.status === PayoutStatus.FAILED ? null : pspManager.getAvailableProviders()[0],
          pspPayoutId: payoutResponse.payoutId || null,
          pspFees: payoutResponse.feesPaisa ? BigInt(payoutResponse.feesPaisa) : null,
          status:
            payoutResponse.status === PayoutStatus.PROCESSED
              ? SettlementStatus.PAID_OUT
              : payoutResponse.status === PayoutStatus.FAILED
              ? SettlementStatus.FAILED
              : SettlementStatus.CREDITED,
          paidOutAt:
            payoutResponse.status === PayoutStatus.PROCESSED ? payoutResponse.processedAt : null,
        },
      });

      logger.info('PSP payout triggered', {
        paymentId,
        payoutId: payoutResponse.payoutId,
        status: payoutResponse.status,
      });
    } catch (error) {
      logger.error('Failed to trigger PSP payout', {
        paymentId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }
}

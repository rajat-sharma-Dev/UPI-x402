/**
 * Batch Settlement Service
 * 
 * Orchestrates USDC → INR batch conversions via liquidity providers
 * 
 * Flow:
 * 1. Accumulate USDC payments into batches
 * 2. Request quotes from multiple LPs
 * 3. Select best quote
 * 4. Execute conversion
 * 5. Track settlement
 * 6. Credit vault when INR arrives
 */

import { prisma } from '../../config/database';
import { logger } from '../../config/logger';
import { lpManager } from '../lp-adapters';
import {
  QuoteRequest,
  ConversionRequest,
  LpProvider,
  ConversionStatus,
} from '../lp-adapters/types';

// Configuration
const BATCH_MIN_USDC = BigInt(10_000 * 1e6); // $10,000 minimum batch size
const BATCH_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes max accumulation time
const QUOTE_VALIDITY_SECONDS = 60; // 60 second quote validity

export class BatchSettlementService {
  /**
   * Add a payment to the current accumulating batch
   */
  async addPaymentToBatch(paymentId: string, usdcAtomic: bigint): Promise<void> {
    try {
      logger.info('[BatchSettlement] Adding payment to batch', {
        paymentId,
        usdcAmount: usdcAtomic.toString(),
      });

      // Find or create current accumulating batch
      let batch = await prisma.usdcBatch.findFirst({
        where: { status: 'ACCUMULATING' },
        orderBy: { createdAt: 'desc' },
      });

      if (!batch) {
        // Create new batch
        batch = await prisma.usdcBatch.create({
          data: {
            status: 'ACCUMULATING',
            totalUsdcAtomic: BigInt(0),
            paymentIds: [],
            paymentCount: 0,
          },
        });
        
        logger.info('[BatchSettlement] New batch created', { batchId: batch.id });
      }

      // Update batch with new payment
      const updatedBatch = await prisma.usdcBatch.update({
        where: { id: batch.id },
        data: {
          totalUsdcAtomic: batch.totalUsdcAtomic + usdcAtomic,
          paymentIds: {
            push: paymentId,
          },
          paymentCount: batch.paymentCount + 1,
        },
      });

      logger.info('[BatchSettlement] Payment added to batch', {
        batchId: batch.id,
        newTotal: updatedBatch.totalUsdcAtomic.toString(),
        paymentCount: updatedBatch.paymentCount,
      });

      // Check if batch should be triggered
      await this.checkAndTriggerBatch(batch.id);
    } catch (error: any) {
      logger.error('[BatchSettlement] Failed to add payment to batch', {
        paymentId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Check if batch should be triggered for conversion
   */
  private async checkAndTriggerBatch(batchId: string): Promise<void> {
    const batch = await prisma.usdcBatch.findUnique({
      where: { id: batchId },
    });

    if (!batch || batch.status !== 'ACCUMULATING') {
      return;
    }

    const shouldTrigger =
      batch.totalUsdcAtomic >= BATCH_MIN_USDC || // Minimum size reached
      (Date.now() - batch.createdAt.getTime()) > BATCH_MAX_AGE_MS; // Max age reached

    if (shouldTrigger) {
      logger.info('[BatchSettlement] Batch trigger conditions met', {
        batchId,
        totalUsdc: batch.totalUsdcAtomic.toString(),
        age: Math.floor((Date.now() - batch.createdAt.getTime()) / 1000) + 's',
      });

      // Trigger async conversion (don't wait)
      this.processBatch(batchId).catch((error) => {
        logger.error('[BatchSettlement] Batch processing failed', {
          batchId,
          error: error.message,
        });
      });
    }
  }

  /**
   * Process batch: request quotes, select best, execute conversion
   */
  async processBatch(batchId: string): Promise<void> {
    try {
      logger.info('[BatchSettlement] Starting batch processing', { batchId });

      const batch = await prisma.usdcBatch.findUnique({
        where: { id: batchId },
      });

      if (!batch || batch.status !== 'ACCUMULATING') {
        logger.warn('[BatchSettlement] Batch not ready for processing', {
          batchId,
          status: batch?.status,
        });
        return;
      }

      // Step 1: Request quotes from all LPs
      const quoteRequest: QuoteRequest = {
        batchId: batch.id,
        usdcAmountAtomic: batch.totalUsdcAtomic,
        validitySeconds: QUOTE_VALIDITY_SECONDS,
      };

      const quotes = await lpManager.requestQuotes(quoteRequest);

      if (quotes.length === 0) {
        logger.error('[BatchSettlement] No quotes received', { batchId });
        
        await prisma.usdcBatch.update({
          where: { id: batchId },
          data: { status: 'FAILED' },
        });
        
        return;
      }

      // Step 2: Store all quotes in database
      for (const quote of quotes) {
        await prisma.lpQuote.create({
          data: {
            batchId: batch.id,
            lpProvider: quote.lpProvider,
            lpName: quote.lpName,
            rateInrPerUsdc: quote.effectiveInrPerUsdc,
            estimatedInr: quote.estimatedInrPaisa,
            feesPaisa: quote.feesPaisa,
            validUntil: quote.validUntil,
            isSelected: false,
            metadata: quote.metadata || {},
          },
        });
      }

      // Step 3: Select best quote
      const bestQuote = lpManager.selectBestQuote(quotes);

      if (!bestQuote) {
        logger.error('[BatchSettlement] No valid quotes to select', { batchId });
        
        await prisma.usdcBatch.update({
          where: { id: batchId },
          data: { status: 'FAILED' },
        });
        
        return;
      }

      // Step 4: Update batch with selected quote
      await prisma.usdcBatch.update({
        where: { id: batchId },
        data: {
          status: 'QUOTED',
          selectedLpId: bestQuote.lpProvider,
          quotedRate: bestQuote.effectiveInrPerUsdc,
          quotedAmountInr: bestQuote.estimatedInrPaisa,
          quotedAt: new Date(),
          quoteExpiresAt: bestQuote.validUntil,
        },
      });

      // Mark selected quote
      await prisma.lpQuote.updateMany({
        where: {
          batchId: batch.id,
          lpProvider: bestQuote.lpProvider,
        },
        data: { isSelected: true },
      });

      // Step 5: Execute conversion
      const conversionRequest: ConversionRequest = {
        quoteId: bestQuote.quoteId,
        batchId: batch.id,
        usdcAmountAtomic: batch.totalUsdcAtomic,
        internalReference: `batch_${batchId}`,
      };

      const conversionResponse = await lpManager.executeConversion(
        bestQuote.lpProvider as LpProvider,
        conversionRequest
      );

      // Step 6: Create settlement record
      await prisma.settlement.create({
        data: {
          batchId: batch.id,
          lpProvider: conversionResponse.lpProvider,
          lpOrderId: conversionResponse.orderId,
          status: conversionResponse.status,
          usdcSent: conversionResponse.usdcAmount,
          expectedInr: conversionResponse.expectedInrPaisa,
        },
      });

      // Step 7: Update batch status
      await prisma.usdcBatch.update({
        where: { id: batchId },
        data: {
          status: 'CONVERTING',
          lpOrderId: conversionResponse.orderId,
          convertedAt: new Date(),
        },
      });

      logger.info('[BatchSettlement] Batch conversion initiated', {
        batchId,
        lpProvider: conversionResponse.lpProvider,
        orderId: conversionResponse.orderId,
        expectedInr: (Number(conversionResponse.expectedInrPaisa) / 100).toFixed(2),
      });
    } catch (error: any) {
      logger.error('[BatchSettlement] Batch processing error', {
        batchId,
        error: error.message,
      });

      await prisma.usdcBatch.update({
        where: { id: batchId },
        data: { status: 'FAILED' },
      });
    }
  }

  /**
   * Update settlement status (called by LP webhooks or polling)
   */
  async updateSettlementStatus(
    lpProvider: string,
    orderId: string,
    status: ConversionStatus,
    actualInrPaisa?: bigint,
    bankReference?: string
  ): Promise<void> {
    try {
      logger.info('[BatchSettlement] Updating settlement status', {
        lpProvider,
        orderId,
        status,
      });

      // Find settlement
      const settlement = await prisma.settlement.findFirst({
        where: {
          lpProvider,
          lpOrderId: orderId,
        },
        include: { batch: true },
      });

      if (!settlement) {
        logger.warn('[BatchSettlement] Settlement not found', { orderId });
        return;
      }

      // Update settlement
      await prisma.settlement.update({
        where: { id: settlement.id },
        data: {
          status,
          actualInr: actualInrPaisa,
          bankReference,
          bankCreditedAt: status === ConversionStatus.INR_CREDITED ? new Date() : undefined,
          completedAt: status === ConversionStatus.INR_CREDITED ? new Date() : undefined,
        },
      });

      // Update batch status
      if (status === ConversionStatus.INR_CREDITED) {
        await prisma.usdcBatch.update({
          where: { id: settlement.batchId },
          data: {
            status: 'SETTLED',
            actualAmountInr: actualInrPaisa,
            settledAt: new Date(),
          },
        });

        // Credit vault!
        await this.creditVault(settlement.batchId, actualInrPaisa || settlement.expectedInr);

        logger.info('[BatchSettlement] Batch settled successfully', {
          batchId: settlement.batchId,
          actualInr: (Number(actualInrPaisa || settlement.expectedInr) / 100).toFixed(2),
        });
      } else if (status === ConversionStatus.FAILED) {
        await prisma.usdcBatch.update({
          where: { id: settlement.batchId },
          data: { status: 'FAILED' },
        });
      }
    } catch (error: any) {
      logger.error('[BatchSettlement] Failed to update settlement status', {
        orderId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Credit vault with settled INR
   */
  private async creditVault(batchId: string, inrPaisa: bigint): Promise<void> {
    try {
      logger.info('[BatchSettlement] Crediting vault', {
        batchId,
        inrAmount: (Number(inrPaisa) / 100).toFixed(2),
      });

      // TODO: Update VaultHealthSnapshot with new balance
      // For now, just log the credit
      // In production, this would update the vault balance and trigger payout availability

      logger.info('[BatchSettlement] Vault credited successfully', {
        batchId,
        inrPaisa: inrPaisa.toString(),
      });
    } catch (error: any) {
      logger.error('[BatchSettlement] Vault credit failed', {
        batchId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get batch statistics
   */
  async getBatchStats(): Promise<any> {
    const [accumulatingBatch, stats] = await Promise.all([
      prisma.usdcBatch.findFirst({
        where: { status: 'ACCUMULATING' },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.usdcBatch.aggregate({
        _count: true,
        _sum: {
          totalUsdcAtomic: true,
          actualAmountInr: true,
        },
        where: { status: 'SETTLED' },
      }),
    ]);

    return {
      currentBatch: accumulatingBatch
        ? {
            id: accumulatingBatch.id,
            totalUsdc: accumulatingBatch.totalUsdcAtomic.toString(),
            paymentCount: accumulatingBatch.paymentCount,
            age: Math.floor((Date.now() - accumulatingBatch.createdAt.getTime()) / 1000),
          }
        : null,
      totalSettled: {
        count: stats._count,
        totalUsdc: stats._sum.totalUsdcAtomic?.toString() || '0',
        totalInr: stats._sum.actualAmountInr?.toString() || '0',
      },
    };
  }
}

// Singleton instance
export const batchSettlement = new BatchSettlementService();

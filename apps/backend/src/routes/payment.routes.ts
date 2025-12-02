/**
 * Payment Routes
 * 
 * Handles x402 payment flow:
 * - Initiate payment (generate PaymentRequirements)
 * - Verify payment (check X-PAYMENT header)
 * - Get payment status
 */

import { Router, Request, Response } from 'express';
import { x402Service } from '../services/x402/x402-service';
import { generatePaymentReference } from '../services/x402/helpers';
import { prisma } from '../config/database';
import { logger } from '../config/logger';
import { paymentRateLimiter } from '../middleware';
import { Resource } from '@usdc-inr/shared';

const router = Router();

/**
 * Test endpoint - Returns 402 Payment Required with x402 requirements
 * 
 * This demonstrates the basic x402 flow without middleware.
 */
router.get('/test', paymentRateLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const resource = `${req.protocol}://${req.headers.host}${req.originalUrl}` as Resource;
    
    // Create payment requirements
    const paymentRequirements = x402Service.createPaymentRequirements(
      '$0.001', // 0.001 USDC
      resource,
      'Test x402 payment endpoint'
    );
    
    // Check if X-PAYMENT header is present
    const payment = req.header('X-PAYMENT');
    
    if (!payment) {
      // Return 402 Payment Required with requirements
      res.status(402).json({
        x402Version: 1,
        error: 'X-PAYMENT header is required',
        accepts: [paymentRequirements],
      });
      return;
    }
    
    // Verify payment
    const verificationResult = await x402Service.verifyPayment(payment, [paymentRequirements]);
    
    if (!verificationResult.isValid) {
      res.status(402).json({
        x402Version: 1,
        error: verificationResult.invalidReason || 'Payment verification failed',
        accepts: [paymentRequirements],
        payer: verificationResult.payer,
      });
      return;
    }
    
    // Payment verified - return protected resource
    res.json({
      success: true,
      message: 'Payment verified! This is your protected content.',
      data: {
        weather: 'sunny',
        temperature: 70,
      },
    });
    
    // TODO: Settle payment asynchronously in production
    // This would credit vault, trigger hedging, etc.
    
  } catch (error) {
    logger.error('Test endpoint error', { error });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/v1/payment/initiate
 * 
 * x402-protected endpoint for payment initiation.
 * 
 * Flow:
 * 1. First request (no X-PAYMENT) → 402 Payment Required
 * 2. Client signs payment payload
 * 3. Retry with X-PAYMENT header → 200 OK (payment accepted)
 */
router.post('/initiate', paymentRateLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { qrData, amountINR } = req.body;
    
    if (!qrData || !amountINR) {
      res.status(400).json({ error: 'qrData and amountINR are required' });
      return;
    }
    
    const paymentReference = generatePaymentReference();
    const resource = `${req.protocol}://${req.headers.host}/api/v1/payment/initiate` as Resource;
    
    // Calculate USDC amount from INR (using fixed rate for now)
    // TODO: Get real-time exchange rate in Phase 4
    const EXCHANGE_RATE = 84.5; // 1 USDC = 84.5 INR
    const usdcAmount = (parseFloat(amountINR) / EXCHANGE_RATE).toFixed(6);
    
    // Create x402 payment requirements
    const paymentRequirements = x402Service.createPaymentRequirements(
      `$${usdcAmount}` as `$${number}`,
      resource,
      `USDC payment for ${amountINR} INR`
    );
    
    // Check for X-PAYMENT header
    const payment = req.header('X-PAYMENT');
    
    if (!payment) {
      // Return 402 Payment Required with x402 requirements
      res.status(402).json({
        x402Version: 1,
        error: 'X-PAYMENT header is required',
        accepts: [paymentRequirements],
        paymentReference,
      });
      return;
    }
    
    logger.info('Received X-PAYMENT header', {
      paymentReference,
      paymentLength: payment.length,
      paymentPreview: payment.substring(0, 50) + '...',
    });
    
    // Verify payment via x402 facilitator
    const verificationResult = await x402Service.verifyPayment(payment, [paymentRequirements]);
    
    logger.info('Verification result', {
      paymentReference,
      isValid: verificationResult.isValid,
      invalidReason: verificationResult.invalidReason,
      payer: verificationResult.payer,
    });
    
    if (!verificationResult.isValid) {
      res.status(402).json({
        x402Version: 1,
        error: verificationResult.invalidReason || 'Payment verification failed',
        accepts: [paymentRequirements],
        payer: verificationResult.payer,
        paymentReference,
      });
      return;
    }
    
    // Payment signature verified! Store as PENDING
    // On-chain settlement will happen AFTER INR delivery succeeds
    logger.info('Payment signature verified via x402', {
      paymentReference,
      payer: verificationResult.payer,
      amountINR,
      usdcAmount,
    });
    
    // Store payment as PENDING (not yet settled on-chain)
    const payment_record = await prisma.payment.create({
      data: {
        paymentReference,
        x402Version: 1,
        network: paymentRequirements.network,
        asset: paymentRequirements.asset,
        amountUSDC: paymentRequirements.maxAmountRequired,
        payTo: paymentRequirements.payTo,
        payer: verificationResult.payer!, // Address of the user who signed the payment
        resource: paymentRequirements.resource,
        deadline: Math.floor(Date.now() / 1000) + 300,
        nonce: paymentReference,
        signature: payment, // Store the X-PAYMENT header for later settlement
        status: 'PENDING', // Not settled yet!
        transactionHash: null,
      },
    });
    
    logger.info('Payment stored as PENDING', {
      paymentReference,
      paymentId: payment_record.id,
    });
    
    // ============================================================================
    // DEMO MODE: Immediate on-chain settlement for performance testing
    // ============================================================================
    // In production, settlement happens AFTER INR delivery via POST /:id/settle
    // For demo, we'll settle immediately and measure the exact time
    // ============================================================================
    
    const settlementStartTime = Date.now();
    logger.info('🚀 [DEMO] Starting immediate on-chain settlement', {
      paymentReference,
      paymentId: payment_record.id,
    });
    
    // Settle on-chain using the verified signature
    const settleResult = await x402Service.settlePayment(
      payment,
      paymentRequirements
    );
    
    const settlementEndTime = Date.now();
    const settlementDuration = settlementEndTime - settlementStartTime;
    
    if (!settleResult.success) {
      logger.error('❌ On-chain settlement failed', {
        paymentReference,
        error: settleResult.error,
        duration: `${settlementDuration}ms`,
      });
      
      // Update status to FAILED
      await prisma.payment.update({
        where: { id: payment_record.id },
        data: { status: 'FAILED' },
      });
      
      res.status(500).json({
        success: false,
        error: 'On-chain settlement failed',
        details: settleResult.error,
        paymentReference,
        paymentId: payment_record.id,
        settlementDuration: `${settlementDuration}ms`,
      });
      return;
    }
    
    // Update payment status to SETTLED
    await prisma.payment.update({
      where: { id: payment_record.id },
      data: {
        status: 'SETTLED',
        transactionHash: settleResult.transactionHash as `0x${string}`,
      },
    });
    
    logger.info('✅ Payment settled on-chain successfully', {
      paymentReference,
      paymentId: payment_record.id,
      transactionHash: settleResult.transactionHash,
      settlementDuration: `${settlementDuration}ms`,
      settlementSpeed: settlementDuration < 1000 ? '🚀 BLAZING FAST' : settlementDuration < 3000 ? '⚡ FAST' : '🐢 SLOW',
    });
    
    // Return success with settlement details and performance metrics
    res.json({
      success: true,
      paymentReference,
      paymentId: payment_record.id,
      payer: verificationResult.payer,
      status: 'SETTLED',
      transactionHash: settleResult.transactionHash,
      message: '[DEMO] Payment settled on-chain immediately for performance testing.',
      amountUSDC: paymentRequirements.maxAmountRequired,
      amountINR,
      performanceMetrics: {
        settlementDuration: `${settlementDuration}ms`,
        settlementDurationMs: settlementDuration,
        settlementSpeed: settlementDuration < 1000 ? 'BLAZING_FAST' : settlementDuration < 3000 ? 'FAST' : 'SLOW',
        timestamp: new Date().toISOString(),
      },
    });
    
    // Note: In production, remove this immediate settlement block
    // and use the two-step flow via POST /:id/settle endpoint
    
  } catch (error) {
    logger.error('Payment initiation error', { error });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/v1/payment/:id/settle
 * 
 * Settles a PENDING payment on-chain after INR delivery succeeds.
 * 
 * This endpoint should be called AFTER the company has successfully
 * delivered INR to the customer's bank account.
 * 
 * Flow:
 * 1. Company delivers INR to customer
 * 2. Delivery confirmed (via bank webhook or manual verification)
 * 3. Call this endpoint to settle USDC on-chain
 * 4. Payment status updated to SETTLED
 */
router.post('/:id/settle', async (req: Request, res: Response): Promise<void> => {
  try {
    const paymentId = req.params.id; // Keep as string (Prisma uses string IDs)
    
    // Get payment from database
    const payment_record = await prisma.payment.findUnique({
      where: { id: paymentId },
    });
    
    if (!payment_record) {
      res.status(404).json({ error: 'Payment not found' });
      return;
    }
    
    if (payment_record.status !== 'PENDING') {
      res.status(400).json({ 
        error: `Payment is already ${payment_record.status}`,
        status: payment_record.status,
      });
      return;
    }
    
    logger.info('Starting on-chain settlement', {
      paymentId,
      paymentReference: payment_record.paymentReference,
      payer: payment_record.payer,
    });
    
    // Reconstruct PaymentRequirements from stored data
    const paymentRequirements = x402Service.createPaymentRequirements(
      `$${(parseInt(payment_record.amountUSDC) / 1_000_000).toFixed(6)}` as `$${number}`,
      payment_record.resource as Resource,
      'USDC payment settlement'
    );
    
    // Settle on-chain using stored signature
    const settleResult = await x402Service.settlePayment(
      payment_record.signature,
      paymentRequirements
    );
    
    if (!settleResult.success) {
      logger.error('On-chain settlement failed', {
        paymentId,
        error: settleResult.error,
      });
      
      // Update status to FAILED
      await prisma.payment.update({
        where: { id: paymentId },
        data: { status: 'FAILED' },
      });
      
      res.status(500).json({
        error: 'On-chain settlement failed',
        details: settleResult.error,
      });
      return;
    }
    
    // Update payment status to SETTLED
    await prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: 'SETTLED',
        transactionHash: settleResult.transactionHash as `0x${string}`,
      },
    });
    
    logger.info('Payment settled on-chain successfully', {
      paymentId,
      transactionHash: settleResult.transactionHash,
    });
    
    res.json({
      success: true,
      paymentId,
      paymentReference: payment_record.paymentReference,
      status: 'SETTLED',
      transactionHash: settleResult.transactionHash,
      message: 'Payment settled on-chain successfully',
    });
    
    // TODO: Credit vault and trigger hedging
    
  } catch (error) {
    logger.error('Payment settlement error', { error });
    res.status(500).json({ error: 'Failed to settle payment' });
  }
});

/**
 * POST /api/v1/payment/submit
 * 
 * Submit a signed x402 payment.
 */
router.post('/submit', paymentRateLimiter, async (req: Request, res: Response): Promise<void> => {
  try {
    const { paymentReference, x402Payment } = req.body;
    
    if (!paymentReference || !x402Payment) {
      res.status(400).json({ 
        error: 'paymentReference and x402Payment are required' 
      });
      return;
    }
    
    // TODO: Implement payment submission logic
    // - Verify payment
    // - Store in database
    // - Trigger onchain watcher
    // - Credit vault
    
    res.json({
      success: false,
      error: 'Payment submission not yet implemented - Phase 2',
    });
    
  } catch (error) {
    logger.error('Payment submission error', { error });
    res.status(500).json({ error: 'Failed to submit payment' });
  }
});

/**
 * GET /api/v1/payment/status/:paymentReference
 * 
 * Get payment status.
 */
router.get('/status/:paymentReference', async (req: Request, res: Response): Promise<void> => {
  try {
    const { paymentReference } = req.params;
    
    const payment = await prisma.payment.findUnique({
      where: { paymentReference },
      include: { vaultEntry: true },
    });
    
    if (!payment) {
      res.status(404).json({ error: 'Payment not found' });
      return;
    }
    
    res.json({
      paymentId: payment.id,
      paymentReference: payment.paymentReference,
      status: payment.status,
      settlementStatus: payment.vaultEntry?.status,
      transactionHash: payment.transactionHash,
      blockNumber: payment.blockNumber?.toString(),
      paidOutAt: payment.vaultEntry?.paidOutAt,
      pspReference: payment.vaultEntry?.pspPayoutId,
    });
    
  } catch (error) {
    logger.error('Payment status error', { error });
    res.status(500).json({ error: 'Failed to get payment status' });
  }
});

export default router;

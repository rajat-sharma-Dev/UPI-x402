import { createPublicClient, http, parseAbiItem, Address } from 'viem';
import { baseSepolia } from 'viem/chains';
import { logger } from '../../config/logger';
import { env } from '../../config/env';
import { batchSettlement } from '../batch-settlement';
import { prisma } from '../../config/database';
import { PaymentStatus } from '@usdc-inr/shared';

/**
 * OnchainWatcher - Monitors USDC transfers on Base Sepolia to receiver address
 * Phase 3: Adds payments to LP batch settlement instead of immediate vault credit
 */
export class OnchainWatcher {
  private client;
  private isWatching = false;
  private lastProcessedBlock = 0n;
  private pollIntervalMs = 5000; // 5 seconds

  constructor() {
    // Create viem public client for Base Sepolia
    this.client = createPublicClient({
      chain: baseSepolia,
      transport: http(env.NODE_PROVIDER_URL),
    });
  }

  /**
   * Start watching for USDC transfers
   */
  async start(): Promise<void> {
    if (this.isWatching) {
      logger.warn('OnchainWatcher already running');
      return;
    }

    this.isWatching = true;
    logger.info('🔍 OnchainWatcher starting...', {
      receiver: env.RECEIVER_WALLET_ADDRESS,
      network: env.NETWORK,
      chainId: env.CHAIN_ID,
    });

    // Get current block number
    this.lastProcessedBlock = await this.client.getBlockNumber();
    logger.info(`Starting from block: ${this.lastProcessedBlock}`);

    // Start polling loop
    this.poll();
  }

  /**
   * Stop watching
   */
  stop(): void {
    this.isWatching = false;
    logger.info('🛑 OnchainWatcher stopped');
  }

  /**
   * Poll for new blocks and process USDC transfers
   */
  private async poll(): Promise<void> {
    while (this.isWatching) {
      try {
        await this.checkForTransfers();
        await this.sleep(this.pollIntervalMs);
      } catch (error) {
        logger.error('Error in poll loop:', error);
        await this.sleep(this.pollIntervalMs);
      }
    }
  }

  /**
   * Check for USDC Transfer events to receiver address
   */
  private async checkForTransfers(): Promise<void> {
    try {
      const currentBlock = await this.client.getBlockNumber();

      if (currentBlock <= this.lastProcessedBlock) {
        // No new blocks
        return;
      }

      logger.debug(`Checking blocks ${this.lastProcessedBlock + 1n} to ${currentBlock}`);

      // Get Transfer events to receiver address
      // Transfer(address indexed from, address indexed to, uint256 value)
      const logs = await this.client.getLogs({
        address: env.USDC_CONTRACT_ADDRESS as Address,
        event: parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)'),
        args: {
          to: env.RECEIVER_WALLET_ADDRESS as Address,
        },
        fromBlock: this.lastProcessedBlock + 1n,
        toBlock: currentBlock,
      });

      if (logs.length > 0) {
        logger.info(`Found ${logs.length} USDC transfers`, {
          blocks: `${this.lastProcessedBlock + 1n}-${currentBlock}`,
        });

        for (const log of logs) {
          await this.processTransfer(log);
        }
      }

      this.lastProcessedBlock = currentBlock;
    } catch (error) {
      logger.error('Error checking for transfers:', error);
      throw error;
    }
  }

  /**
   * Process a single USDC Transfer event
   */
  private async processTransfer(log: any): Promise<void> {
    try {
      const { transactionHash, blockNumber, args } = log;

      if (!args || !transactionHash || !blockNumber) {
        logger.warn('Invalid transfer log:', log);
        return;
      }

      const { from, value } = args as { from: Address; to: Address; value: bigint };

      logger.info('Processing USDC transfer', {
        txHash: transactionHash,
        from,
        to: env.RECEIVER_WALLET_ADDRESS,
        amount: value.toString(),
        block: blockNumber,
      });

      // Check if we already processed this transaction
      const existingPayment = await prisma.payment.findFirst({
        where: { transactionHash: transactionHash.toLowerCase() },
      });

      if (existingPayment) {
        logger.debug(`Transaction ${transactionHash} already processed, skipping`);
        return;
      }

      // Fetch full transaction details
      const tx = await this.client.getTransaction({ hash: transactionHash });
      const block = await this.client.getBlock({ blockNumber });

      // Extract payment reference from input data
      // TODO: Implement proper x402 decoding
      const paymentReference = this.extractPaymentReference(tx.input);

      // Create Payment record
      const payment = await prisma.payment.create({
        data: {
          paymentReference: paymentReference || `onchain-${transactionHash.slice(0, 16)}`,
          x402Version: 1,
          network: env.NETWORK,
          asset: env.USDC_CONTRACT_ADDRESS,
          amountUSDC: value.toString(),
          payTo: env.RECEIVER_WALLET_ADDRESS,
          payer: from.toLowerCase(),
          // x402 fields - TODO: decode from tx.input
          resource: 'https://example.com/api/payment', // Placeholder
          deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
          nonce: transactionHash.slice(0, 16),
          signature: '0x' + '0'.repeat(130), // Placeholder
          transactionHash: transactionHash.toLowerCase(),
          blockNumber: blockNumber,
          blockTimestamp: new Date(Number(block.timestamp) * 1000),
          status: PaymentStatus.PENDING,
        },
      });

      logger.info(`✅ Payment ${payment.id} created`, {
        reference: payment.paymentReference,
        amount: value.toString(),
      });

      // Add payment to batch settlement queue
      await batchSettlement.addPaymentToBatch(payment.id, value);
    } catch (error) {
      logger.error('Error processing transfer:', error);
      // Don't throw - continue processing other transfers
    }
  }

  /**
   * Extract payment reference from transaction input
   * TODO: Implement proper x402 decoding
   */
  private extractPaymentReference(_input: string): string | null {
    try {
      // x402 payment data is typically encoded in the input
      // For now, return null - implement proper decoding in production
      return null;
    } catch (error) {
      logger.error('Error extracting payment reference:', error);
      return null;
    }
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get watcher status
   */
  getStatus(): {
    isWatching: boolean;
    lastProcessedBlock: string;
    receiver: string;
    network: string;
  } {
    return {
      isWatching: this.isWatching,
      lastProcessedBlock: this.lastProcessedBlock.toString(),
      receiver: env.RECEIVER_WALLET_ADDRESS,
      network: env.NETWORK,
    };
  }
}

/**
 * x402 Payment Service
 * 
 * Production implementation of x402 Payment Request Protocol
 * Based on x402 package from npm.
 * 
 * This service:
 * - Creates x402 PaymentRequirements
 * - Verifies x402 payment payloads via facilitator
 * - Settles payments via facilitator (async)
 * - Integrates with vault for delayed settlement
 * 
 * IMPORTANT: x402 SDK uses EIP-3009 TransferWithAuthorization
 * - Method: TransferWithAuthorization (NOT ReceiveWithAuthorization)
 * - EIP-712 domain: { name: "USD Coin", version: "2", chainId, verifyingContract }
 * - Message types: { from, to, value, validAfter, validBefore, nonce }
 * - Compatible with USDC and other ERC-3644 compliant tokens
 */

import {
  Network,
  PaymentRequirements,
  Price,
  Resource,
  PaymentResponse,
} from '@usdc-inr/shared';
import { ENV } from '../../config/env';
import { logger } from '../../config/logger';
import { createPublicClient, http, createWalletClient, publicActions } from 'viem';
import { base, baseSepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';

// Import x402 SDK functions
import { verify as facilitatorVerify, settle as facilitatorSettle } from 'x402/facilitator';
import { exact } from 'x402/schemes';
import { processPriceToAtomicAmount } from './helpers';

/**
 * x402 Service Class
 * 
 * Provides methods to create payment requirements and verify payments using the x402 facilitator.
 */
export class X402Service {
  private payTo: `0x${string}`;
  private network: Network;
  private publicClient: any;
  private walletClient: any;
  
  constructor() {
    this.payTo = ENV.RECEIVER_WALLET_ADDRESS;
    this.network = ENV.NETWORK as Network;
    
    // Create viem public client for verification
    const chain = this.network === 'base' ? base : baseSepolia;
    // Use fallback transports with timeout and retry configuration
    this.publicClient = createPublicClient({
      chain,
      transport: http(undefined, {
        timeout: 30000, // 30 second timeout
        retryCount: 3,
        retryDelay: 1000,
      }),
    });
    
    // Create wallet client for settlement (optional - only if private key is set)
    const settlementKey = process.env.SETTLEMENT_PRIVATE_KEY;
    if (settlementKey && settlementKey.startsWith('0x')) {
      try {
        const account = privateKeyToAccount(settlementKey as `0x${string}`);
        // Create wallet client and extend it with public actions for x402 settle
        const baseWalletClient = createWalletClient({
          account,
          chain,
          transport: http(undefined, {
            timeout: 30000, // 30 second timeout
            retryCount: 3,
            retryDelay: 1000,
          }),
        });
        
        // Extend with public actions for verification
        this.walletClient = Object.assign(baseWalletClient, publicActions(baseWalletClient));
        
        logger.info('✅ x402 Service initialized with settlement capability', {
          payTo: this.payTo,
          network: this.network,
          settlementWallet: account.address,
        });
      } catch (error) {
        logger.warn('⚠️ Failed to initialize settlement wallet', { error });
        logger.info('✅ x402 Service initialized (verification only)', {
          payTo: this.payTo,
          network: this.network,
        });
      }
    } else {
      logger.warn('⚠️ SETTLEMENT_PRIVATE_KEY not configured - settlement disabled');
      logger.info('✅ x402 Service initialized (verification only)', {
        payTo: this.payTo,
        network: this.network,
      });
    }
  }
  
  /**
   * Create exact payment requirements for a given price and resource
   * Following the advanced x402 pattern from advancedx402.txt
   * 
   * @param price - Price in USD (e.g., "$0.001") or TokenAmount
   * @param resource - Resource URL being protected
   * @param description - Human-readable description
   * @returns PaymentRequirements object
   */
  createPaymentRequirements(
    price: Price,
    resource: Resource,
    description: string = ''
  ): PaymentRequirements {
    try {
      // Use x402's processPriceToAtomicAmount helper
      const atomicAmountForAsset = processPriceToAtomicAmount(price, this.network);
      
      if ('error' in atomicAmountForAsset) {
        throw new Error(atomicAmountForAsset.error);
      }
      
      const { maxAmountRequired, asset } = atomicAmountForAsset;
      
      // Create PaymentRequirements following x402 spec
      // IMPORTANT: x402 SDK automatically uses EIP-3009 TransferWithAuthorization
      // The 'extra' field provides EIP-712 domain parameters for signature verification
      const requirements: PaymentRequirements = {
        scheme: 'exact',
        network: this.network,
        maxAmountRequired,
        resource,
        description,
        mimeType: '',
        payTo: this.payTo,
        maxTimeoutSeconds: 60,
        asset: asset.address,
        outputSchema: undefined, // Changed from null to undefined for x402 v0.7.3 compatibility
        extra: {
          name: asset.eip712.name,      // EIP-712 domain name: "USD Coin"
          version: asset.eip712.version, // EIP-712 domain version: "2"
        },
      };
      
      logger.debug('Created x402 payment requirements', { requirements });
      
      return requirements;
    } catch (error) {
      logger.error('Failed to create payment requirements', { error, price, resource });
      throw error;
    }
  }
  
  /**
   * Verify a payment against payment requirements
   * Uses x402 facilitator for real verification
   * 
   * @param encodedPayment - Base64-encoded X-PAYMENT header
   * @param requirements - Payment requirements to verify against
   * @returns PaymentResponse with verification result
   */
  async verifyPayment(
    encodedPayment: string,
    requirements: PaymentRequirements[]
  ): Promise<PaymentResponse> {
    try {
      logger.debug('🔍 Starting x402 payment verification', {
        requirementsCount: requirements.length,
        paymentHeaderLength: encodedPayment.length,
      });
      
      // Decode the payment using x402 SDK
      let decodedPayment: any;
      try {
        decodedPayment = exact.evm.decodePayment(encodedPayment);
        logger.debug('📦 Decoded payment', { 
          network: decodedPayment.network, // v0.7.3 uses 'network' not 'networkId'
          scheme: decodedPayment.scheme,
          resource: decodedPayment.resource,
          from: decodedPayment.from,
          payload: decodedPayment.payload,
          fullPayment: JSON.stringify(decodedPayment, null, 2),
        });
      } catch (error) {
        logger.error('❌ Failed to decode payment', { error });
        return {
          isValid: false,
          invalidReason: 'Invalid payment encoding',
        };
      }
      
      // Convert to x402 PaymentRequirements format for facilitator
      const paymentRequirements = requirements[0];
      
      // Fix outputSchema: x402 expects undefined, not null
      const x402Requirements = {
        ...paymentRequirements,
        outputSchema: paymentRequirements.outputSchema ?? undefined,
      };
      
      // Verify via x402 facilitator (v0.7.3 uses verify function directly)
      try {
        logger.info('📡 Verifying payment via x402 facilitator...');
        
        // DEBUG: Log the exact EIP-712 parameters we expect
        const chain = this.network === 'base' ? base : baseSepolia;
        logger.info('🔍 Expected EIP-712 domain:', {
          name: paymentRequirements.extra.name,
          version: paymentRequirements.extra.version,
          chainId: chain.id,
          verifyingContract: paymentRequirements.asset,
        });
        
        logger.info('🔍 Authorization message:', {
          from: decodedPayment.payload.authorization.from,
          to: decodedPayment.payload.authorization.to,
          value: decodedPayment.payload.authorization.value,
          validAfter: decodedPayment.payload.authorization.validAfter,
          validBefore: decodedPayment.payload.authorization.validBefore,
          nonce: decodedPayment.payload.authorization.nonce,
        });
        
        logger.info('🔍 Signature:', {
          signature: decodedPayment.payload.signature,
          length: decodedPayment.payload.signature.length,
        });
        
        // v0.7.3 API: verify(client, payload, paymentRequirements, config?)
        const response = await facilitatorVerify(
          this.publicClient,
          decodedPayment,
          x402Requirements as any
        );
        
        if (!response.isValid) {
          logger.warn('❌ Facilitator rejected payment', {
            reason: response.invalidReason,
          });
          
          return {
            isValid: false,
            invalidReason: response.invalidReason,
          };
        }
        
        logger.info('✅ Payment verified successfully via x402 facilitator');
        
        // Extract payer address from the authorization payload
        // In EIP-3009, the payer is in payload.authorization.from
        const payerAddress = decodedPayment.payload?.authorization?.from || 
                            decodedPayment.from ||
                            undefined;
        
        logger.debug('Extracted payer address', { 
          payer: payerAddress,
          hasPayload: !!decodedPayment.payload,
          hasAuthorization: !!decodedPayment.payload?.authorization,
        });
        
        return {
          isValid: true,
          payer: payerAddress, // Return the payer address from decoded payment
        };
      } catch (error) {
        logger.error('❌ Facilitator verification error', { 
          error,
          message: error instanceof Error ? error.message : 'Unknown error',
        });
        
        return {
          isValid: false,
          invalidReason: error instanceof Error ? error.message : 'Facilitator error',
        };
      }
    } catch (error) {
      logger.error('❌ Payment verification error', { 
        error,
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined,
      });
      
      return {
        isValid: false,
        invalidReason: error instanceof Error ? error.message : 'Unknown verification error',
      };
    }
  }
  
  /**
   * Settle a payment (async settlement for vault integration)
   * Uses x402 facilitator for real on-chain settlement
   * 
   * @param encodedPayment - Base64-encoded X-PAYMENT header
   * @param requirements - Payment requirements
   * @returns Settlement response
   */
  async settlePayment(
    encodedPayment: string,
    requirements: PaymentRequirements
  ): Promise<{ 
    success: boolean; 
    transactionHash?: string; 
    error?: string;
    settleResponseHeader?: string;
  }> {
    try {
      if (!this.walletClient) {
        logger.error('❌ Wallet client not configured - cannot settle');
        return {
          success: false,
          error: 'Settlement wallet not configured',
        };
      }
      
      logger.info('💰 Starting payment settlement');
      
      // Decode the payment using x402 SDK
      let decodedPayment: any;
      try {
        decodedPayment = exact.evm.decodePayment(encodedPayment);
        logger.debug('📦 Decoded payment for settlement', {
          network: decodedPayment.network,
          scheme: decodedPayment.scheme,
        });
      } catch (error) {
        logger.error('❌ Failed to decode payment', { error });
        return {
          success: false,
          error: 'Invalid payment encoding',
        };
      }
      
      // Fix outputSchema: x402 expects undefined, not null
      const x402Requirements = {
        ...requirements,
        outputSchema: requirements.outputSchema ?? undefined,
      };
      
      // WORKAROUND: x402 facilitator has a bug where it truncates the signature's v byte
      // We'll call transferWithAuthorization directly instead
      try {
        logger.info('Settling payment directly (x402 SDK signature parsing bug workaround)...');
        
        // Extract authorization params
        const authorization = decodedPayment.payload.authorization;
        const signature = decodedPayment.payload.signature;
        
        // Parse signature into v, r, s components
        const r = `0x${signature.slice(2, 66)}` as `0x${string}`;
        const s = `0x${signature.slice(66, 130)}` as `0x${string}`;
        const v = parseInt(signature.slice(130, 132), 16);
        
        logger.debug('Parsed signature components:', { v, r, s, fullSignature: signature });
        
        // First verify the signature is valid using x402 facilitator
        logger.info('Verifying signature before settlement...');
        const verifyResponse = await facilitatorVerify(
          this.publicClient,
          decodedPayment,
          x402Requirements as any
        );
        
        if (!verifyResponse.isValid) {
          logger.error('❌ Signature verification failed before settlement', {
            reason: verifyResponse.invalidReason,
          });
          return {
            success: false,
            error: verifyResponse.invalidReason || 'Invalid signature',
          };
        }
        
        logger.info('✅ Signature verified, proceeding with on-chain settlement');
        
        // USDC transferWithAuthorization ABI
        const TRANSFER_WITH_AUTHORIZATION_ABI = [{
          inputs: [
            { name: 'from', type: 'address' },
            { name: 'to', type: 'address' },
            { name: 'value', type: 'uint256' },
            { name: 'validAfter', type: 'uint256' },
            { name: 'validBefore', type: 'uint256' },
            { name: 'nonce', type: 'bytes32' },
            { name: 'v', type: 'uint8' },
            { name: 'r', type: 'bytes32' },
            { name: 's', type: 'bytes32' }
          ],
          name: 'transferWithAuthorization',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function'
        }] as const;
        
        // Call transferWithAuthorization
        const hash = await this.walletClient.writeContract({
          address: requirements.asset as `0x${string}`,
          abi: TRANSFER_WITH_AUTHORIZATION_ABI,
          functionName: 'transferWithAuthorization',
          args: [
            authorization.from as `0x${string}`,
            authorization.to as `0x${string}`,
            BigInt(authorization.value),
            BigInt(authorization.validAfter),
            BigInt(authorization.validBefore),
            authorization.nonce as `0x${string}`,
            v,
            r,
            s
          ]
        });
        
        logger.info('✅ Transaction submitted', { hash });
        
        // Wait for confirmation
        const receipt = await this.walletClient.waitForTransactionReceipt({ hash });
        
        logger.info('✅ Payment settled successfully on-chain', {
          transactionHash: receipt.transactionHash,
          blockNumber: receipt.blockNumber,
        });
        
        return {
          success: true,
          transactionHash: receipt.transactionHash,
        };
      } catch (error) {
        logger.error('❌ Direct settlement error', { 
          error,
          message: error instanceof Error ? error.message : 'Unknown error',
        });
        
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Facilitator settlement error',
        };
      }
    } catch (error) {
      logger.error('❌ Payment settlement error', { error });
      
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown settlement error',
      };
    }
  }
  
  /**
   * Decode an x402 payment payload (for debugging)
   * Note: The x402 package doesn't expose a direct decode function,
   * so we'll use verification to parse the payload
   * 
   * @param encodedPayment - Base64-encoded X-PAYMENT header
   * @returns Decoded payment info or null
   */
  decodePayment(_encodedPayment: string): any | null {
    try {
      // The x402 package doesn't expose a standalone decode function
      // Payment structure is verified during verification/settlement
      logger.debug('Payment decode requested - use verifyPayment instead');
      return null;
    } catch (error) {
      logger.error('Failed to decode payment', { error });
      return null;
    }
  }
}

// Export singleton instance
export const x402Service = new X402Service();

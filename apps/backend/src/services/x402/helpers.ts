/**
 * x402 Helper Functions
 * 
 * Utility functions for processing prices, matching requirements, etc.
 * Based on advancedx402.txt examples.
 */

import { Network, Price, TokenAsset, PaymentPayload, PaymentRequirements } from '@usdc-inr/shared';
import { USDC_CONTRACTS } from '@usdc-inr/shared';

/**
 * Process a price (either string or TokenAmount) to atomic units
 * 
 * @param price - Price in USD format (e.g., "$0.001") or TokenAmount
 * @param network - Blockchain network
 * @returns Object with maxAmountRequired and asset details
 */
export function processPriceToAtomicAmount(
  price: Price,
  network: Network
): { maxAmountRequired: string; asset: TokenAsset } | { error: string } {
  try {
    // If price is already a TokenAmount, return it
    if (typeof price === 'object' && 'amount' in price) {
      return {
        maxAmountRequired: price.amount,
        asset: price.asset,
      };
    }
    
    // Parse USD string format (e.g., "$0.001")
    if (typeof price === 'string' && price.startsWith('$')) {
      const usdAmount = parseFloat(price.substring(1));
      
      if (isNaN(usdAmount) || usdAmount <= 0) {
        return { error: 'Invalid USD amount' };
      }
      
      // Get USDC contract for network
      const asset = USDC_CONTRACTS[network];
      
      if (!asset) {
        return { error: `Unsupported network: ${network}` };
      }
      
      // Convert USD to USDC atomic units (assuming 1 USD = 1 USDC)
      // USDC has 6 decimals, so multiply by 1,000,000
      const atomicAmount = Math.floor(usdAmount * Math.pow(10, asset.decimals));
      
      return {
        maxAmountRequired: atomicAmount.toString(),
        asset,
      };
    }
    
    return { error: 'Unsupported price format' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

/**
 * Find a matching payment requirement from an array of requirements
 * 
 * @param requirements - Array of payment requirements
 * @param payment - Payment payload to match
 * @returns Matching requirement or undefined
 */
export function findMatchingPaymentRequirements(
  requirements: PaymentRequirements[],
  payment: PaymentPayload
): PaymentRequirements | undefined {
  return requirements.find((req) => {
    return (
      req.network === payment.network &&
      req.asset === payment.asset &&
      req.payTo === payment.payTo &&
      BigInt(payment.amount) <= BigInt(req.maxAmountRequired)
    );
  });
}

/**
 * Generate a unique payment reference
 * 
 * @returns Payment reference string (e.g., "PAY_1234567890")
 */
export function generatePaymentReference(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `PAY_${timestamp}_${random}`;
}

/**
 * Calculate deadline timestamp (Unix timestamp in seconds)
 * 
 * @param offsetSeconds - Seconds from now
 * @returns Unix timestamp
 */
export function calculateDeadline(offsetSeconds: number = 300): number {
  return Math.floor(Date.now() / 1000) + offsetSeconds;
}

/**
 * Encode payment response header
 * 
 * @param settleResponse - Settlement response from facilitator
 * @returns Encoded X-PAYMENT-RESPONSE header
 */
export function settleResponseHeader(settleResponse: any): string {
  // TODO: Implement proper encoding based on x402 spec
  // For now, return a placeholder
  return Buffer.from(JSON.stringify(settleResponse)).toString('base64');
}

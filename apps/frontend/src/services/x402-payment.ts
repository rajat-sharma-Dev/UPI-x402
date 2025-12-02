/**
 * x402 Payment Client
 * 
 * Handles x402 payment flow using the x402 SDK:
 * 1. Request protected resource → Get 402 with PaymentRequirements
 * 2. Sign payment using x402/schemes (exact.evm.createPaymentHeader)
 * 3. Retry with X-PAYMENT header
 */

import { WalletClient } from 'viem';
import type { PaymentRequirements } from '@usdc-inr/shared';
import { exact } from 'x402/schemes';

export interface X402ErrorResponse {
  x402Version: number;
  error: string;
  accepts: PaymentRequirements[];
  paymentReference?: string;
  payer?: `0x${string}`;
}

/**
 * Create and sign an x402 payment with EIP-3009 TransferWithAuthorization
 * 
 * IMPORTANT: x402 SDK uses EIP-3009 TransferWithAuthorization (NOT ReceiveWithAuthorization)
 * - The payer signs the authorization
 * - The payee executes transferWithAuthorization on-chain
 * - This is the standard x402 flow for USDC payments
 */
export async function createX402Payment(
  walletClient: WalletClient,
  paymentRequirements: PaymentRequirements
): Promise<string> {
  if (!walletClient.account) {
    throw new Error('Wallet client must have an account');
  }

  console.log('Creating x402 payment with requirements:', paymentRequirements);

  const account = walletClient.account;
  const chainId = await walletClient.getChainId();
  
  // Generate nonce (32 bytes as hex string)
  const nonceBytes = crypto.getRandomValues(new Uint8Array(32));
  const nonce = `0x${Array.from(nonceBytes).map(b => b.toString(16).padStart(2, '0')).join('')}` as `0x${string}`;
  
  // Calculate timestamps
  // IMPORTANT: Give enough time for settlement (5 minutes)
  const validAfter = BigInt(Math.floor(Date.now() / 1000) - 300); // 5 minutes before
  const validBefore = BigInt(Math.floor(Date.now() / 1000) + 300); // 5 minutes after
  const value = BigInt(paymentRequirements.maxAmountRequired);
  
  const authorizationParams = {
    from: account.address,
    to: paymentRequirements.payTo,
    value,
    validAfter,
    validBefore,
    nonce,
  };
  
  console.log('Authorization params:', {
    from: authorizationParams.from,
    to: authorizationParams.to,
    value: authorizationParams.value.toString(),
    validAfter: authorizationParams.validAfter.toString(),
    validBefore: authorizationParams.validBefore.toString(),
    nonce: authorizationParams.nonce,
  });
  
  // Sign with TransferWithAuthorization
  const signature = await walletClient.signTypedData({
    account,
    domain: {
      name: paymentRequirements.extra.name,
      version: paymentRequirements.extra.version,
      chainId,
      verifyingContract: paymentRequirements.asset,
    },
    types: {
      TransferWithAuthorization: [
        { name: 'from', type: 'address' },
        { name: 'to', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'validAfter', type: 'uint256' },
        { name: 'validBefore', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' },
      ],
    },
    primaryType: 'TransferWithAuthorization',
    message: authorizationParams,
  });

  console.log('✅ Signature created:', signature);

  // Create payment payload - x402 SDK expects signature as string and authorization values as strings
  const paymentPayload = {
    x402Version: 1,
    scheme: 'exact',
    network: paymentRequirements.network,
    payload: {
      signature,  // Keep as hex string
      authorization: {
        from: authorizationParams.from,
        to: authorizationParams.to,
        value: authorizationParams.value.toString(),  // Convert BigInt to string
        validAfter: authorizationParams.validAfter.toString(),  // Convert BigInt to string
        validBefore: authorizationParams.validBefore.toString(),  // Convert BigInt to string
        nonce: authorizationParams.nonce,
      },
    },
  };

  console.log('Payment payload:', paymentPayload);

  // Encode using x402's encodePayment
  const encodedPayment = exact.evm.encodePayment(paymentPayload as any);

  console.log('✅ Encoded payment:', encodedPayment.substring(0, 100) + '...');

  return encodedPayment;
}

/**
 * Make an x402-protected HTTP request
 * 
 * Automatically handles 402 responses and payment flow
 */
export async function makeX402Request(
  url: string,
  walletClient: WalletClient,
  options: RequestInit = {}
): Promise<Response> {
  console.log('Making x402 request to:', url);
  
  // First request (no X-PAYMENT header)
  let response = await fetch(url, options);

  console.log('First response status:', response.status);

  // If 402 Payment Required, handle payment flow
  if (response.status === 402) {
    const errorResponse: X402ErrorResponse = await response.json();
    console.log('402 Error response:', errorResponse);
    
    const requirements = errorResponse.accepts[0];

    if (!requirements) {
      throw new Error('No payment requirements provided');
    }

    console.log('Payment requirements:', requirements);

    // Validate requirements structure
    if (!requirements.extra) {
      throw new Error('Payment requirements missing EIP-712 domain info (extra field)');
    }

    // Create x402 payment
    const x402Payment = await createX402Payment(walletClient, requirements);

    console.log('Retrying with X-PAYMENT header');

    // Retry with X-PAYMENT header
    response = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        'X-PAYMENT': x402Payment,
      },
    });
    
    console.log('Second response status:', response.status);
  }

  return response;
}

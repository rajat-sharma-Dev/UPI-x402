/**
 * Shared constants for USDC → INR Payment Platform
 */

import { Network, TokenAsset } from '../types';

// ============================================
// NETWORK CONFIGURATIONS
// ============================================

export const NETWORKS = {
  'base-sepolia': {
    chainId: 84532,
    name: 'Base Sepolia',
    rpcUrls: ['https://sepolia.base.org'],
    blockExplorerUrls: ['https://sepolia.basescan.org'],
    nativeCurrency: {
      name: 'Ethereum',
      symbol: 'ETH',
      decimals: 18,
    },
  },
  base: {
    chainId: 8453,
    name: 'Base',
    rpcUrls: ['https://mainnet.base.org'],
    blockExplorerUrls: ['https://basescan.org'],
    nativeCurrency: {
      name: 'Ethereum',
      symbol: 'ETH',
      decimals: 18,
    },
  },
} as const;

// ============================================
// TOKEN CONFIGURATIONS
// ============================================

export const USDC_CONTRACTS: Record<Network, TokenAsset> = {
  'base-sepolia': {
    address: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
    decimals: 6,
    eip712: {
      name: 'USD Coin',
      version: '2',
    },
  },
  base: {
    address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    decimals: 6,
    eip712: {
      name: 'USD Coin',
      version: '2',
    },
  },
};

// ============================================
// X402 CONFIGURATION
// ============================================

export const X402_VERSION = 1;

export const X402_DEFAULT_TIMEOUT_SECONDS = 60;

export const FACILITATOR_URLS = {
  'base-sepolia': 'https://x402.org/facilitator',
  // TODO: Add mainnet facilitator URL when available from Coinbase
  base: 'https://x402.org/facilitator', // PLACEHOLDER
} as const;

// ============================================
// PAYMENT CONFIGURATION
// ============================================

export const PAYMENT_CONSTANTS = {
  // Minimum payment in USDC (0.01 USDC = 10,000 atomic units)
  MIN_USDC_AMOUNT: '10000',
  
  // Maximum payment in USDC (10,000 USDC)
  MAX_USDC_AMOUNT: '10000000000',
  
  // Payment deadline offset (seconds from now)
  DEFAULT_DEADLINE_OFFSET: 300, // 5 minutes
  
  // Payment reference prefix
  PAYMENT_REF_PREFIX: 'PAY',
} as const;

// ============================================
// VAULT & SETTLEMENT CONFIGURATION
// ============================================

export const VAULT_CONSTANTS = {
  // Instant credit threshold (in paisa)
  INSTANT_CREDIT_THRESHOLD: 100000000, // 10 lakh rupees
  
  // Reserve ratio (minimum USDC reserve as % of INR liabilities)
  MIN_RESERVE_RATIO: 0.2, // 20%
  
  // Hedging window (milliseconds)
  HEDGING_WINDOW_MS: 15 * 60 * 1000, // 15 minutes
} as const;

// ============================================
// PSP CONFIGURATION
// ============================================

export const PSP_CONSTANTS = {
  // Razorpay configuration
  RAZORPAY: {
    TEST_BASE_URL: 'https://api.razorpay.com/v1',
    MAX_PAYOUT_AMOUNT_INR: 100000000, // 10 lakh paisa = 10 lakh rupees
    RETRY_ATTEMPTS: 3,
    RETRY_BACKOFF_MS: 5000,
  },
  
  // Stripe configuration
  STRIPE: {
    TEST_BASE_URL: 'https://api.stripe.com/v1',
    MAX_PAYOUT_AMOUNT_INR: 100000000,
    RETRY_ATTEMPTS: 3,
    RETRY_BACKOFF_MS: 5000,
  },
} as const;

// ============================================
// QR CODE CONSTANTS
// ============================================

export const QR_CONSTANTS = {
  // UPI URL pattern
  UPI_URL_PATTERN: /^upi:\/\/pay\?/i,
  
  // PhonePe URL pattern
  PHONEPE_URL_PATTERN: /phonepe|phonepay/i,
  
  // Paytm URL pattern
  PAYTM_URL_PATTERN: /paytm/i,
  
  // GPay URL pattern
  GPAY_URL_PATTERN: /gpay|google.*pay/i,
  
  // BHIM URL pattern
  BHIM_URL_PATTERN: /bhim/i,
} as const;

// ============================================
// RATE LIMITING
// ============================================

export const RATE_LIMITS = {
  // Public API endpoints
  PUBLIC: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 100,
  },
  
  // Payment endpoints (stricter)
  PAYMENT: {
    WINDOW_MS: 15 * 60 * 1000,
    MAX_REQUESTS: 20,
  },
  
  // Admin endpoints
  ADMIN: {
    WINDOW_MS: 15 * 60 * 1000,
    MAX_REQUESTS: 1000,
  },
} as const;

// ============================================
// ERROR CODES
// ============================================

export const ERROR_CODES = {
  // X402 Errors
  X402_INVALID_PAYMENT: 'X402_INVALID_PAYMENT',
  X402_PAYMENT_EXPIRED: 'X402_PAYMENT_EXPIRED',
  X402_SIGNATURE_INVALID: 'X402_SIGNATURE_INVALID',
  X402_AMOUNT_MISMATCH: 'X402_AMOUNT_MISMATCH',
  
  // QR Errors
  QR_PARSE_FAILED: 'QR_PARSE_FAILED',
  QR_UNSUPPORTED_TYPE: 'QR_UNSUPPORTED_TYPE',
  QR_INVALID_AMOUNT: 'QR_INVALID_AMOUNT',
  
  // Payment Errors
  PAYMENT_NOT_FOUND: 'PAYMENT_NOT_FOUND',
  PAYMENT_ALREADY_SETTLED: 'PAYMENT_ALREADY_SETTLED',
  PAYMENT_VERIFICATION_FAILED: 'PAYMENT_VERIFICATION_FAILED',
  
  // Vault Errors
  VAULT_INSUFFICIENT_RESERVE: 'VAULT_INSUFFICIENT_RESERVE',
  VAULT_CREDIT_FAILED: 'VAULT_CREDIT_FAILED',
  
  // PSP Errors
  PSP_PAYOUT_FAILED: 'PSP_PAYOUT_FAILED',
  PSP_WEBHOOK_VERIFICATION_FAILED: 'PSP_WEBHOOK_VERIFICATION_FAILED',
  
  // Compliance Errors
  KYC_NOT_APPROVED: 'KYC_NOT_APPROVED',
  KYT_HIGH_RISK: 'KYT_HIGH_RISK',
} as const;

// ============================================
// INDIAN CURRENCY UTILITIES
// ============================================

export const CURRENCY_UTILS = {
  INR_TO_PAISA: (inr: number): number => Math.round(inr * 100),
  PAISA_TO_INR: (paisa: number): number => paisa / 100,
  
  USDC_TO_ATOMIC: (usdc: number): string => {
    // USDC has 6 decimals
    return Math.round(usdc * 1_000_000).toString();
  },
  
  ATOMIC_TO_USDC: (atomic: string): number => {
    return parseInt(atomic) / 1_000_000;
  },
  
  // Format INR with Indian numbering system
  FORMAT_INR: (paisa: number): string => {
    const inr = paisa / 100;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(inr);
  },
} as const;

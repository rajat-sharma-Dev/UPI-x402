/**
 * Environment Configuration
 * 
 * Validates and exports environment variables with type safety.
 */

import { config } from 'dotenv';
import { z } from 'zod';

// Load environment variables
config();

const envSchema = z.object({
  // Application
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('4021'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  
  // x402 & Blockchain
  X402_SPEC_PATH: z.string().optional(),
  FACILITATOR_URL: z.string().url().default('https://x402.org/facilitator'),
  NODE_PROVIDER_URL: z.string().url(),
  RECEIVER_WALLET_ADDRESS: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  CHAIN_ID: z.string().default('84532'),
  NETWORK: z.enum(['base', 'base-sepolia']).default('base-sepolia'),
  USDC_CONTRACT_ADDRESS: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  
  // Database & Cache
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  
  // PSP - Razorpay
  PSP_RAZORPAY_KEY_ID: z.string().optional(),
  PSP_RAZORPAY_KEY_SECRET: z.string().optional(),
  PSP_RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  
  // PSP - Stripe
  PSP_STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  PSP_STRIPE_SECRET_KEY: z.string().optional(),
  PSP_STRIPE_WEBHOOK_SECRET: z.string().optional(),
  
  // Hedging (stubbed)
  HEDGING_AMM_ENDPOINT: z.string().optional(),
  HEDGING_CEX_API_KEY: z.string().optional(),
  HEDGING_CEX_API_SECRET: z.string().optional(),
  HEDGING_WINDOW_MINUTES: z.string().default('15'),
  HEDGING_SLIPPAGE_THRESHOLD: z.string().default('0.02'),
  
  // Compliance
  KYC_PROVIDER_KEY: z.string().optional(),
  KYC_PROVIDER_SECRET: z.string().optional(),
  KYT_PROVIDER_KEY: z.string().optional(),
  
  // Security
  JWT_SECRET: z.string().min(32),
  
  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: z.string().default('900000'),
  RATE_LIMIT_MAX_REQUESTS: z.string().default('100'),
  
  // Logging
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
});

const parseEnv = () => {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('❌ Invalid environment variables:');
      error.errors.forEach((err) => {
        console.error(`  - ${err.path.join('.')}: ${err.message}`);
      });
      process.exit(1);
    }
    throw error;
  }
};

export const env = parseEnv();

// Export typed environment
export const ENV = {
  // App
  NODE_ENV: env.NODE_ENV,
  PORT: parseInt(env.PORT),
  FRONTEND_URL: env.FRONTEND_URL,
  IS_PRODUCTION: env.NODE_ENV === 'production',
  IS_DEVELOPMENT: env.NODE_ENV === 'development',
  
  // Blockchain
  FACILITATOR_URL: env.FACILITATOR_URL,
  NODE_PROVIDER_URL: env.NODE_PROVIDER_URL,
  RECEIVER_WALLET_ADDRESS: env.RECEIVER_WALLET_ADDRESS as `0x${string}`,
  CHAIN_ID: parseInt(env.CHAIN_ID),
  NETWORK: env.NETWORK,
  USDC_CONTRACT_ADDRESS: env.USDC_CONTRACT_ADDRESS as `0x${string}`,
  
  // Database
  DATABASE_URL: env.DATABASE_URL,
  REDIS_URL: env.REDIS_URL,
  
  // PSP
  PSP: {
    RAZORPAY: {
      KEY_ID: env.PSP_RAZORPAY_KEY_ID,
      KEY_SECRET: env.PSP_RAZORPAY_KEY_SECRET,
      WEBHOOK_SECRET: env.PSP_RAZORPAY_WEBHOOK_SECRET,
    },
    STRIPE: {
      PUBLISHABLE_KEY: env.PSP_STRIPE_PUBLISHABLE_KEY,
      SECRET_KEY: env.PSP_STRIPE_SECRET_KEY,
      WEBHOOK_SECRET: env.PSP_STRIPE_WEBHOOK_SECRET,
    },
  },
  
  // Hedging
  HEDGING: {
    AMM_ENDPOINT: env.HEDGING_AMM_ENDPOINT,
    CEX_API_KEY: env.HEDGING_CEX_API_KEY,
    CEX_API_SECRET: env.HEDGING_CEX_API_SECRET,
    WINDOW_MINUTES: parseInt(env.HEDGING_WINDOW_MINUTES),
    SLIPPAGE_THRESHOLD: parseFloat(env.HEDGING_SLIPPAGE_THRESHOLD),
  },
  
  // Compliance
  COMPLIANCE: {
    KYC_PROVIDER_KEY: env.KYC_PROVIDER_KEY,
    KYC_PROVIDER_SECRET: env.KYC_PROVIDER_SECRET,
    KYT_PROVIDER_KEY: env.KYT_PROVIDER_KEY,
  },
  
  // Security
  JWT_SECRET: env.JWT_SECRET,
  
  // Rate Limiting
  RATE_LIMIT: {
    WINDOW_MS: parseInt(env.RATE_LIMIT_WINDOW_MS),
    MAX_REQUESTS: parseInt(env.RATE_LIMIT_MAX_REQUESTS),
  },
  
  // Logging
  LOG_LEVEL: env.LOG_LEVEL,
} as const;

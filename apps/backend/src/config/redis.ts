/**
 * Redis Configuration
 * 
 * Redis client for caching and BullMQ.
 */

import Redis from 'ioredis';
import { ENV } from './env';
import { logger } from './logger';

// Create Redis client
export const redis = new Redis(ENV.REDIS_URL, {
  maxRetriesPerRequest: null, // Required for BullMQ
  enableReadyCheck: false,
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

redis.on('connect', () => {
  logger.info('✅ Redis connected');
});

redis.on('error', (error) => {
  logger.error('❌ Redis error:', error);
});

redis.on('close', () => {
  logger.warn('⚠️  Redis connection closed');
});

// Graceful shutdown
process.on('beforeExit', async () => {
  await redis.quit();
});

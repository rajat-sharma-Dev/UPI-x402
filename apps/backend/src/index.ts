/**
 * Express Application Entry Point
 * 
 * USDC → INR Payment Platform Backend
 */

import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ENV } from './config/env';
import { logger } from './config/logger';
import { requestLogger, errorHandler, publicRateLimiter, adminRateLimiter } from './middleware';

// Import routes
import healthRoutes from './routes/health.routes';
import paymentRoutes from './routes/payment.routes';
import adminRoutes, { setWatcherInstance } from './routes/admin.routes';
import webhookRoutes from './routes/webhook.routes';

// Create Express app
const app: Application = express();

// ============================================
// MIDDLEWARE
// ============================================

// Security headers
app.use(helmet());

// CORS
app.use(cors({
  origin: ENV.FRONTEND_URL,
  credentials: true,
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging
app.use(requestLogger);

// Rate limiting
app.use('/api/v1/payment', publicRateLimiter);
app.use('/api/v1/webhooks', publicRateLimiter);

// ============================================
// ROUTES
// ============================================

// Health check
app.use('/health', healthRoutes);

// Payment API
app.use('/api/v1/payment', paymentRoutes);

// Admin API (with lenient rate limiting)
app.use('/api/v1/admin', adminRateLimiter, adminRoutes);

// Webhook endpoints (PSP callbacks)
app.use('/api/v1/webhooks', webhookRoutes);

// Root endpoint
app.get('/', (_req, res) => {
  res.json({
    name: 'USDC → INR Payment Platform API',
    version: '1.0.0',
    status: 'online',
    documentation: '/api/docs', // TODO: Add OpenAPI docs
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    path: req.path,
  });
});

// ============================================
// ERROR HANDLING
// ============================================

app.use(errorHandler);

// ============================================
// SERVER STARTUP
// ============================================

const startServer = async () => {
  try {
    // Test database connection
    const { prisma } = await import('./config/database');
    await prisma.$connect();
    logger.info('✅ Database connected');
    
    // Test Redis connection
    const { redis } = await import('./config/redis');
    await redis.ping();
    logger.info('✅ Redis connected');
    
    // Start onchain watcher
    const { OnchainWatcher } = await import('./services/onchain-watcher/watcher');
    const watcher = new OnchainWatcher();
    await watcher.start();
    
    // Set watcher instance for admin routes
    setWatcherInstance(watcher);
    
    // Start Express server
    const server = app.listen(ENV.PORT, () => {
      logger.info(`🚀 Server running on http://localhost:${ENV.PORT}`);
      logger.info(`📡 Environment: ${ENV.NODE_ENV}`);
      logger.info(`🔗 Network: ${ENV.NETWORK}`);
      logger.info(`💰 Receiver: ${ENV.RECEIVER_WALLET_ADDRESS}`);
    });

    // Graceful shutdown
    const shutdown = async () => {
      logger.info('⏳ Shutting down gracefully...');
      
      // Stop watcher
      watcher.stop();
      
      server.close(async () => {
        await prisma.$disconnect();
        await redis.quit();
        logger.info('✅ Server shut down complete');
        process.exit(0);
      });
      
      // Force shutdown after 10 seconds
      setTimeout(() => {
        logger.error('❌ Forced shutdown');
        process.exit(1);
      }, 10000);
    };
    
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
    
  } catch (error) {
    logger.error('❌ Failed to start server', { error });
    process.exit(1);
  }
};

// Start server
startServer();

export default app;

import { Router, Request, Response } from 'express';
import { OnchainWatcher } from '../services/onchain-watcher';
import { VaultService } from '../services/vault';
import { batchSettlement } from '../services/batch-settlement';
import { lpManager } from '../services/lp-adapters';

const router = Router();
const vaultService = new VaultService();

// Global watcher instance will be set by the main server
let watcherInstance: OnchainWatcher | null = null;

export function setWatcherInstance(watcher: OnchainWatcher) {
  watcherInstance = watcher;
}

/**
 * GET /api/v1/admin/watcher/status
 * Get onchain watcher status
 */
router.get('/watcher/status', async (_req: Request, res: Response): Promise<void> => {
  if (!watcherInstance) {
    res.status(503).json({
      error: 'Watcher not initialized',
    });
    return;
  }

  const status = watcherInstance.getStatus();
  res.json(status);
});

/**
 * GET /api/v1/admin/vault/stats
 * Get vault statistics
 */
router.get('/vault/stats', async (_req: Request, res: Response): Promise<void> => {
  try {
    const stats = await vaultService.getVaultStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to fetch vault stats',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/v1/admin/batch/stats
 * Get batch settlement statistics
 */
router.get('/batch/stats', async (_req: Request, res: Response): Promise<void> => {
  try {
    const stats = await batchSettlement.getBatchStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to fetch batch stats',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/v1/admin/lp/providers
 * Get available LP providers
 */
router.get('/lp/providers', async (_req: Request, res: Response): Promise<void> => {
  try {
    const providers = lpManager.getAvailableProviders();
    res.json({
      providers,
      count: providers.length,
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to fetch LP providers',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;

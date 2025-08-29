import { Router } from 'express';
import { DashboardController } from '@/controllers/dashboardController';
import { authenticateToken, requirePremium } from '@/middleware/auth';

const router = Router();
const dashboardController = new DashboardController();

// Admin dashboard routes (require authentication)
router.get('/', 
  authenticateToken,
  requirePremium, // Only premium users can access dashboard
  dashboardController.getDashboard
);

router.get('/health', 
  authenticateToken,
  requirePremium,
  dashboardController.getSystemHealth
);

router.get('/scraping', 
  authenticateToken,
  requirePremium,
  dashboardController.getScrapingStatus
);

router.get('/matching', 
  authenticateToken,
  requirePremium,
  dashboardController.getProductMatchingStatus
);

router.get('/cache', 
  authenticateToken,
  requirePremium,
  dashboardController.getCacheStatus
);

router.post('/alerts/:alertId/resolve', 
  authenticateToken,
  requirePremium,
  dashboardController.resolveAlert
);

export default router;
import { Router } from 'express';
import { ComparisonController } from '@/controllers/comparisonController';
import { optionalAuth } from '@/middleware/auth';

const router = Router();
const comparisonController = new ComparisonController();

router.get('/products/:id', 
  optionalAuth,
  comparisonController.compareProduct
);

router.get('/products/:id/trends', 
  optionalAuth,
  comparisonController.analyzeTrends
);

router.get('/products/:productId/stores/:storeId/history', 
  optionalAuth,
  comparisonController.getPriceHistory
);

router.get('/deals', 
  optionalAuth,
  comparisonController.getDeals
);

export default router;
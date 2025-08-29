import { Router } from 'express';
import { AffiliateController } from '@/controllers/affiliateController';
import { authenticateToken, optionalAuth } from '@/middleware/auth';

const router = Router();
const affiliateController = new AffiliateController();

router.get('/go/:linkId', 
  optionalAuth,
  affiliateController.redirectAffiliate
);

router.post('/generate', 
  authenticateToken,
  affiliateController.generateLink
);

router.get('/stats', 
  authenticateToken,
  affiliateController.getStats
);

router.post('/conversion', 
  affiliateController.trackConversion
);

router.put('/products/:productId/links',
  authenticateToken,
  affiliateController.updateProductLinks
);

export default router;
import { Router } from 'express';
import { ProductController } from '@/controllers/productController';
import { validateRequest, productSearchSchema } from '@/middleware/validation';
import { optionalAuth } from '@/middleware/auth';

const router = Router();

router.get('/search', 
  validateRequest(productSearchSchema),
  optionalAuth,
  ProductController.search
);

router.get('/:id', 
  optionalAuth,
  ProductController.getById
);

router.get('/:id/compare', 
  optionalAuth,
  ProductController.compare
);

export default router;
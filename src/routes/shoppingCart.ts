import { Router } from 'express';
import { ShoppingCartController } from '../controllers/ShoppingCartController';
import { authenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { body, param, query } from 'express-validator';

const router = Router();
const shoppingCartController = new ShoppingCartController();

const cartValidation = [
  body('name').isString().isLength({ min: 1, max: 255 }),
  body('description').optional().isString().isLength({ max: 1000 }),
  body('type').optional().isIn(['grocery', 'electronics', 'general', 'wishlist']),
  body('preferred_currency').optional().isLength({ min: 3, max: 3 })
];

const itemValidation = [
  body('product_id').isUUID(),
  body('quantity').isInt({ min: 1 }),
  body('notes').optional().isString().isLength({ max: 500 }),
  body('priority').optional().isInt({ min: -1, max: 1 }),
  body('preferred_stores').optional().isArray()
];

// Get user's shopping carts
router.get('/', 
  authenticateToken,
  shoppingCartController.getUserCarts
);

// Get cart by ID or session
router.get('/:id',
  param('id').isUUID(),
  validateRequest,
  shoppingCartController.getCart
);

// Create new shopping cart
router.post('/',
  cartValidation,
  validateRequest,
  shoppingCartController.createCart
);

// Update shopping cart
router.put('/:id',
  param('id').isUUID(),
  cartValidation,
  validateRequest,
  shoppingCartController.updateCart
);

// Delete shopping cart
router.delete('/:id',
  param('id').isUUID(),
  validateRequest,
  shoppingCartController.deleteCart
);

// Add item to cart
router.post('/:id/items',
  param('id').isUUID(),
  itemValidation,
  validateRequest,
  shoppingCartController.addItemToCart
);

// Update cart item
router.put('/:id/items/:itemId',
  param('id').isUUID(),
  param('itemId').isUUID(),
  itemValidation,
  validateRequest,
  shoppingCartController.updateCartItem
);

// Remove item from cart
router.delete('/:id/items/:itemId',
  param('id').isUUID(),
  param('itemId').isUUID(),
  validateRequest,
  shoppingCartController.removeItemFromCart
);

// Mark item as completed
router.patch('/:id/items/:itemId/complete',
  param('id').isUUID(),
  param('itemId').isUUID(),
  validateRequest,
  shoppingCartController.markItemComplete
);

// Refresh all prices in cart
router.post('/:id/refresh-prices',
  param('id').isUUID(),
  validateRequest,
  shoppingCartController.refreshCartPrices
);

// Get cart grouped by stores
router.get('/:id/grouped-by-stores',
  param('id').isUUID(),
  validateRequest,
  shoppingCartController.getCartGroupedByStores
);

// Share cart (generate share token)
router.post('/:id/share',
  param('id').isUUID(),
  validateRequest,
  shoppingCartController.shareCart
);

// Get shared cart (public access)
router.get('/shared/:shareToken',
  param('shareToken').isString(),
  validateRequest,
  shoppingCartController.getSharedCart
);

// Create cart from template
router.post('/from-template/:templateId',
  param('templateId').isUUID(),
  cartValidation,
  validateRequest,
  shoppingCartController.createCartFromTemplate
);

// Save cart as template
router.post('/:id/save-as-template',
  param('id').isUUID(),
  body('name').isString().isLength({ min: 1, max: 255 }),
  body('frequency').optional().isIn(['weekly', 'biweekly', 'monthly', 'custom']),
  validateRequest,
  shoppingCartController.saveAsTemplate
);

// Get shopping templates
router.get('/templates/list',
  authenticateToken,
  shoppingCartController.getTemplates
);

// Start shopping session
router.post('/:id/start-session',
  param('id').isUUID(),
  validateRequest,
  shoppingCartController.startShoppingSession
);

// Complete shopping session
router.patch('/sessions/:sessionId/complete',
  param('sessionId').isUUID(),
  body('actual_total').optional().isDecimal(),
  body('items_purchased').optional().isArray(),
  body('stores_visited').optional().isArray(),
  validateRequest,
  shoppingCartController.completeShoppingSession
);

export default router;
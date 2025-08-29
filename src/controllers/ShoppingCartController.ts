import { Request, Response } from 'express';
import { ShoppingCartService } from '../services/ShoppingCartService';
import { logger } from '../utils/logger';

export class ShoppingCartController {
  private shoppingCartService = new ShoppingCartService();

  getUserCarts = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.id;
      const carts = await this.shoppingCartService.getUserCarts(userId);
      
      res.json({
        success: true,
        data: carts
      });
    } catch (error) {
      logger.error('Error getting user carts:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch shopping carts'
      });
    }
  };

  getCart = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      
      const cart = await this.shoppingCartService.getCart(id, userId, sessionId);
      
      if (!cart) {
        res.status(404).json({
          success: false,
          error: 'Shopping cart not found'
        });
        return;
      }

      res.json({
        success: true,
        data: cart
      });
    } catch (error) {
      logger.error('Error getting cart:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch shopping cart'
      });
    }
  };

  createCart = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      const cartData = req.body;
      
      const cart = await this.shoppingCartService.createCart({
        ...cartData,
        user_id: userId,
        session_id: sessionId
      });

      res.status(201).json({
        success: true,
        data: cart
      });
    } catch (error) {
      logger.error('Error creating cart:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create shopping cart'
      });
    }
  };

  updateCart = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      const updateData = req.body;
      
      const cart = await this.shoppingCartService.updateCart(id, updateData, userId, sessionId);
      
      if (!cart) {
        res.status(404).json({
          success: false,
          error: 'Shopping cart not found or access denied'
        });
        return;
      }

      res.json({
        success: true,
        data: cart
      });
    } catch (error) {
      logger.error('Error updating cart:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update shopping cart'
      });
    }
  };

  deleteCart = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      
      const success = await this.shoppingCartService.deleteCart(id, userId, sessionId);
      
      if (!success) {
        res.status(404).json({
          success: false,
          error: 'Shopping cart not found or access denied'
        });
        return;
      }

      res.json({
        success: true,
        message: 'Shopping cart deleted successfully'
      });
    } catch (error) {
      logger.error('Error deleting cart:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete shopping cart'
      });
    }
  };

  addItemToCart = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      const itemData = req.body;
      
      const item = await this.shoppingCartService.addItemToCart(id, itemData, userId, sessionId);
      
      if (!item) {
        res.status(404).json({
          success: false,
          error: 'Shopping cart not found or access denied'
        });
        return;
      }

      res.status(201).json({
        success: true,
        data: item
      });
    } catch (error) {
      logger.error('Error adding item to cart:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to add item to cart'
      });
    }
  };

  updateCartItem = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, itemId } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      const updateData = req.body;
      
      const item = await this.shoppingCartService.updateCartItem(id, itemId, updateData, userId, sessionId);
      
      if (!item) {
        res.status(404).json({
          success: false,
          error: 'Cart item not found or access denied'
        });
        return;
      }

      res.json({
        success: true,
        data: item
      });
    } catch (error) {
      logger.error('Error updating cart item:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update cart item'
      });
    }
  };

  removeItemFromCart = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, itemId } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      
      const success = await this.shoppingCartService.removeItemFromCart(id, itemId, userId, sessionId);
      
      if (!success) {
        res.status(404).json({
          success: false,
          error: 'Cart item not found or access denied'
        });
        return;
      }

      res.json({
        success: true,
        message: 'Item removed from cart successfully'
      });
    } catch (error) {
      logger.error('Error removing cart item:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to remove cart item'
      });
    }
  };

  markItemComplete = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, itemId } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      
      const item = await this.shoppingCartService.markItemComplete(id, itemId, userId, sessionId);
      
      if (!item) {
        res.status(404).json({
          success: false,
          error: 'Cart item not found or access denied'
        });
        return;
      }

      res.json({
        success: true,
        data: item
      });
    } catch (error) {
      logger.error('Error marking item complete:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to mark item as complete'
      });
    }
  };

  refreshCartPrices = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      
      const result = await this.shoppingCartService.refreshCartPrices(id, userId, sessionId);
      
      if (!result) {
        res.status(404).json({
          success: false,
          error: 'Shopping cart not found or access denied'
        });
        return;
      }

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Error refreshing cart prices:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to refresh cart prices'
      });
    }
  };

  getCartGroupedByStores = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      
      const groupedCart = await this.shoppingCartService.getCartGroupedByStores(id, userId, sessionId);
      
      if (!groupedCart) {
        res.status(404).json({
          success: false,
          error: 'Shopping cart not found or access denied'
        });
        return;
      }

      res.json({
        success: true,
        data: groupedCart
      });
    } catch (error) {
      logger.error('Error getting cart grouped by stores:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to group cart by stores'
      });
    }
  };

  shareCart = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      
      const shareToken = await this.shoppingCartService.shareCart(id, userId, sessionId);
      
      if (!shareToken) {
        res.status(404).json({
          success: false,
          error: 'Shopping cart not found or access denied'
        });
        return;
      }

      res.json({
        success: true,
        data: { shareToken }
      });
    } catch (error) {
      logger.error('Error sharing cart:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to share cart'
      });
    }
  };

  getSharedCart = async (req: Request, res: Response): Promise<void> => {
    try {
      const { shareToken } = req.params;
      
      const cart = await this.shoppingCartService.getSharedCart(shareToken);
      
      if (!cart) {
        res.status(404).json({
          success: false,
          error: 'Shared cart not found or expired'
        });
        return;
      }

      res.json({
        success: true,
        data: cart
      });
    } catch (error) {
      logger.error('Error getting shared cart:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch shared cart'
      });
    }
  };

  createCartFromTemplate = async (req: Request, res: Response): Promise<void> => {
    try {
      const { templateId } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      const cartData = req.body;
      
      const cart = await this.shoppingCartService.createCartFromTemplate(templateId, {
        ...cartData,
        user_id: userId,
        session_id: sessionId
      });

      if (!cart) {
        res.status(404).json({
          success: false,
          error: 'Template not found or access denied'
        });
        return;
      }

      res.status(201).json({
        success: true,
        data: cart
      });
    } catch (error) {
      logger.error('Error creating cart from template:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create cart from template'
      });
    }
  };

  saveAsTemplate = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      const templateData = req.body;
      
      const template = await this.shoppingCartService.saveAsTemplate(id, templateData, userId, sessionId);
      
      if (!template) {
        res.status(404).json({
          success: false,
          error: 'Shopping cart not found or access denied'
        });
        return;
      }

      res.status(201).json({
        success: true,
        data: template
      });
    } catch (error) {
      logger.error('Error saving cart as template:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to save cart as template'
      });
    }
  };

  getTemplates = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.id;
      
      const templates = await this.shoppingCartService.getTemplates(userId);
      
      res.json({
        success: true,
        data: templates
      });
    } catch (error) {
      logger.error('Error getting templates:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch templates'
      });
    }
  };

  startShoppingSession = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const sessionId = req.sessionID;
      
      const session = await this.shoppingCartService.startShoppingSession(id, userId, sessionId);
      
      if (!session) {
        res.status(404).json({
          success: false,
          error: 'Shopping cart not found or access denied'
        });
        return;
      }

      res.status(201).json({
        success: true,
        data: session
      });
    } catch (error) {
      logger.error('Error starting shopping session:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to start shopping session'
      });
    }
  };

  completeShoppingSession = async (req: Request, res: Response): Promise<void> => {
    try {
      const { sessionId } = req.params;
      const userId = req.user?.id;
      const completionData = req.body;
      
      const session = await this.shoppingCartService.completeShoppingSession(sessionId, completionData, userId);
      
      if (!session) {
        res.status(404).json({
          success: false,
          error: 'Shopping session not found or access denied'
        });
        return;
      }

      res.json({
        success: true,
        data: session
      });
    } catch (error) {
      logger.error('Error completing shopping session:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to complete shopping session'
      });
    }
  };
}
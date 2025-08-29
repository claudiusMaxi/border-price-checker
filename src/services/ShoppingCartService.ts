import { Knex } from 'knex';
import { v4 as uuidv4 } from 'uuid';
import db from '../config/database';
import { PriceComparisonService } from './PriceComparisonService';
import { logger } from '../utils/logger';
import { redis } from '../config/redis';

export interface ShoppingCart {
  id: string;
  user_id?: string;
  session_id?: string;
  name: string;
  description?: string;
  type: 'grocery' | 'electronics' | 'general' | 'wishlist';
  is_template: boolean;
  is_shared: boolean;
  share_token?: string;
  settings: Record<string, any>;
  last_price_refresh?: Date;
  estimated_total?: number;
  preferred_currency: string;
  created_at: Date;
  updated_at: Date;
  items?: ShoppingCartItem[];
}

export interface ShoppingCartItem {
  id: string;
  cart_id: string;
  product_id: string;
  quantity: number;
  notes?: string;
  is_completed: boolean;
  priority: number;
  preferred_stores: string[];
  price_when_added?: number;
  currency_when_added?: string;
  completed_at?: Date;
  created_at: Date;
  updated_at: Date;
  product?: any;
  current_prices?: any[];
}

export interface ShoppingListTemplate {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  frequency: 'weekly' | 'biweekly' | 'monthly' | 'custom';
  items: Array<{
    product_id: string;
    quantity: number;
    notes?: string;
  }>;
  is_active: boolean;
  next_suggested_date?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface ShoppingSession {
  id: string;
  cart_id: string;
  user_id?: string;
  started_at: Date;
  completed_at?: Date;
  planned_total?: number;
  actual_total?: number;
  savings_achieved?: number;
  stores_visited: string[];
  items_purchased: Array<{
    item_id: string;
    store_id: string;
    price_paid: number;
    quantity_bought: number;
  }>;
  notes?: string;
  status: 'planning' | 'shopping' | 'completed' | 'cancelled';
}

export class ShoppingCartService {
  private priceComparisonService = new PriceComparisonService();

  async getUserCarts(userId?: string, sessionId?: string): Promise<ShoppingCart[]> {
    const query = db('shopping_carts')
      .select('*')
      .orderBy('updated_at', 'desc');

    if (userId) {
      query.where('user_id', userId);
    } else if (sessionId) {
      query.where('session_id', sessionId);
    } else {
      return [];
    }

    return await query;
  }

  async getCart(cartId: string, userId?: string, sessionId?: string): Promise<ShoppingCart | null> {
    const query = db('shopping_carts')
      .select('*')
      .where('id', cartId);

    if (userId) {
      query.where(function() {
        this.where('user_id', userId).orWhere('is_shared', true);
      });
    } else if (sessionId) {
      query.where('session_id', sessionId);
    } else {
      query.where('is_shared', true);
    }

    const cart = await query.first();
    if (!cart) return null;

    // Load cart items with product details
    cart.items = await this.getCartItems(cartId);

    return cart;
  }

  async createCart(cartData: Partial<ShoppingCart>): Promise<ShoppingCart> {
    const id = uuidv4();
    
    const cart = {
      id,
      name: cartData.name!,
      description: cartData.description,
      user_id: cartData.user_id,
      session_id: cartData.session_id,
      type: cartData.type || 'grocery',
      is_template: false,
      is_shared: false,
      settings: cartData.settings || {},
      preferred_currency: cartData.preferred_currency || 'EUR'
    };

    await db('shopping_carts').insert(cart);
    return { ...cart, items: [] } as ShoppingCart;
  }

  async updateCart(
    cartId: string,
    updateData: Partial<ShoppingCart>,
    userId?: string,
    sessionId?: string
  ): Promise<ShoppingCart | null> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart) return null;

    const allowedFields = ['name', 'description', 'type', 'settings', 'preferred_currency'];
    const filteredData = Object.keys(updateData)
      .filter(key => allowedFields.includes(key))
      .reduce((obj: any, key) => {
        obj[key] = updateData[key as keyof ShoppingCart];
        return obj;
      }, {});

    await db('shopping_carts')
      .where('id', cartId)
      .update({
        ...filteredData,
        updated_at: new Date()
      });

    return await this.getCart(cartId, userId, sessionId);
  }

  async deleteCart(cartId: string, userId?: string, sessionId?: string): Promise<boolean> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart) return false;

    await db('shopping_carts').where('id', cartId).del();
    
    // Clear any cached data
    await this.clearCartCache(cartId);
    
    return true;
  }

  async addItemToCart(
    cartId: string,
    itemData: Partial<ShoppingCartItem>,
    userId?: string,
    sessionId?: string
  ): Promise<ShoppingCartItem | null> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart) return null;

    // Check if item already exists in cart
    const existingItem = await db('shopping_cart_items')
      .where({ cart_id: cartId, product_id: itemData.product_id })
      .first();

    if (existingItem) {
      // Update quantity instead of creating duplicate
      const newQuantity = existingItem.quantity + (itemData.quantity || 1);
      return await this.updateCartItem(
        cartId,
        existingItem.id,
        { quantity: newQuantity },
        userId,
        sessionId
      );
    }

    // Get current price for the product
    const currentPrice = await this.priceComparisonService.getCurrentProductPrice(
      itemData.product_id!,
      cart.preferred_currency
    );

    const item = {
      id: uuidv4(),
      cart_id: cartId,
      product_id: itemData.product_id!,
      quantity: itemData.quantity || 1,
      notes: itemData.notes,
      is_completed: false,
      priority: itemData.priority || 0,
      preferred_stores: JSON.stringify(itemData.preferred_stores || []),
      price_when_added: currentPrice?.price,
      currency_when_added: currentPrice?.currency
    };

    await db('shopping_cart_items').insert(item);
    
    // Update cart's estimated total
    await this.updateCartEstimatedTotal(cartId);
    
    // Clear cache
    await this.clearCartCache(cartId);
    
    return await this.getCartItem(item.id);
  }

  async updateCartItem(
    cartId: string,
    itemId: string,
    updateData: Partial<ShoppingCartItem>,
    userId?: string,
    sessionId?: string
  ): Promise<ShoppingCartItem | null> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart) return null;

    const allowedFields = ['quantity', 'notes', 'priority', 'preferred_stores'];
    const filteredData = Object.keys(updateData)
      .filter(key => allowedFields.includes(key))
      .reduce((obj: any, key) => {
        let value = updateData[key as keyof ShoppingCartItem];
        if (key === 'preferred_stores' && Array.isArray(value)) {
          value = JSON.stringify(value);
        }
        obj[key] = value;
        return obj;
      }, {});

    await db('shopping_cart_items')
      .where({ id: itemId, cart_id: cartId })
      .update({
        ...filteredData,
        updated_at: new Date()
      });

    await this.updateCartEstimatedTotal(cartId);
    await this.clearCartCache(cartId);

    return await this.getCartItem(itemId);
  }

  async removeItemFromCart(
    cartId: string,
    itemId: string,
    userId?: string,
    sessionId?: string
  ): Promise<boolean> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart) return false;

    const deleted = await db('shopping_cart_items')
      .where({ id: itemId, cart_id: cartId })
      .del();

    if (deleted > 0) {
      await this.updateCartEstimatedTotal(cartId);
      await this.clearCartCache(cartId);
      return true;
    }

    return false;
  }

  async markItemComplete(
    cartId: string,
    itemId: string,
    userId?: string,
    sessionId?: string
  ): Promise<ShoppingCartItem | null> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart) return null;

    await db('shopping_cart_items')
      .where({ id: itemId, cart_id: cartId })
      .update({
        is_completed: true,
        completed_at: new Date(),
        updated_at: new Date()
      });

    await this.clearCartCache(cartId);
    return await this.getCartItem(itemId);
  }

  async refreshCartPrices(
    cartId: string,
    userId?: string,
    sessionId?: string
  ): Promise<{ updated_items: number; total_savings: number } | null> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart) return null;

    const items = await this.getCartItems(cartId);
    let updatedItems = 0;
    let totalSavings = 0;

    for (const item of items) {
      try {
        // Get current best prices
        const currentPrices = await this.priceComparisonService.getProductPrices(
          item.product_id,
          { currency: cart.preferred_currency }
        );

        if (currentPrices.length > 0) {
          const bestPrice = currentPrices[0];
          
          // Store price history
          await this.storePriceHistory(item.id, bestPrice);
          
          // Calculate savings if we have a previous price
          if (item.price_when_added && bestPrice.price < item.price_when_added) {
            const savings = (item.price_when_added - bestPrice.price) * item.quantity;
            totalSavings += savings;
          }
          
          updatedItems++;
        }
      } catch (error) {
        logger.error(`Error refreshing price for item ${item.id}:`, error);
      }
    }

    // Update cart's last refresh timestamp and estimated total
    await db('shopping_carts')
      .where('id', cartId)
      .update({
        last_price_refresh: new Date(),
        updated_at: new Date()
      });

    await this.updateCartEstimatedTotal(cartId);
    await this.clearCartCache(cartId);

    return { updated_items: updatedItems, total_savings: totalSavings };
  }

  async getCartGroupedByStores(
    cartId: string,
    userId?: string,
    sessionId?: string
  ): Promise<any | null> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart) return null;

    const items = await this.getCartItems(cartId);
    const groupedItems: Record<string, any> = {};

    for (const item of items) {
      // Get current prices for this item
      const prices = await this.priceComparisonService.getProductPrices(
        item.product_id,
        { currency: cart.preferred_currency }
      );

      for (const price of prices) {
        const storeId = price.store_id;
        
        if (!groupedItems[storeId]) {
          groupedItems[storeId] = {
            store: price.store,
            items: [],
            total_price: 0,
            total_items: 0
          };
        }

        groupedItems[storeId].items.push({
          ...item,
          current_price: price.price,
          availability: price.in_stock
        });
        
        groupedItems[storeId].total_price += price.price * item.quantity;
        groupedItems[storeId].total_items += item.quantity;
      }
    }

    // Sort stores by total price (cheapest first)
    const sortedStores = Object.entries(groupedItems)
      .sort(([, a], [, b]) => a.total_price - b.total_price)
      .reduce((acc, [storeId, data]) => {
        acc[storeId] = data;
        return acc;
      }, {} as Record<string, any>);

    return {
      cart,
      stores: sortedStores,
      summary: {
        cheapest_store: Object.keys(sortedStores)[0],
        most_expensive_store: Object.keys(sortedStores)[Object.keys(sortedStores).length - 1],
        potential_savings: this.calculatePotentialSavings(sortedStores)
      }
    };
  }

  async shareCart(cartId: string, userId?: string, sessionId?: string): Promise<string | null> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart) return null;

    const shareToken = uuidv4();

    await db('shopping_carts')
      .where('id', cartId)
      .update({
        is_shared: true,
        share_token: shareToken,
        updated_at: new Date()
      });

    return shareToken;
  }

  async getSharedCart(shareToken: string): Promise<ShoppingCart | null> {
    const cart = await db('shopping_carts')
      .select('*')
      .where({ share_token: shareToken, is_shared: true })
      .first();

    if (!cart) return null;

    cart.items = await this.getCartItems(cart.id);
    return cart;
  }

  async createCartFromTemplate(
    templateId: string,
    cartData: Partial<ShoppingCart>
  ): Promise<ShoppingCart | null> {
    const template = await db('shopping_list_templates')
      .where('id', templateId)
      .first();

    if (!template) return null;

    // Create new cart
    const cart = await this.createCart({
      ...cartData,
      name: cartData.name || `${template.name} - ${new Date().toLocaleDateString()}`
    });

    // Add items from template
    for (const templateItem of template.items) {
      await this.addItemToCart(
        cart.id,
        {
          product_id: templateItem.product_id,
          quantity: templateItem.quantity,
          notes: templateItem.notes
        },
        cartData.user_id,
        cartData.session_id
      );
    }

    return await this.getCart(cart.id, cartData.user_id, cartData.session_id);
  }

  async saveAsTemplate(
    cartId: string,
    templateData: { name: string; frequency?: string },
    userId?: string,
    sessionId?: string
  ): Promise<ShoppingListTemplate | null> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart || !userId) return null; // Templates require authentication

    const items = await this.getCartItems(cartId);
    const templateItems = items.map(item => ({
      product_id: item.product_id,
      quantity: item.quantity,
      notes: item.notes
    }));

    const template = {
      id: uuidv4(),
      user_id: userId,
      name: templateData.name,
      description: cart.description,
      frequency: templateData.frequency || 'weekly',
      items: JSON.stringify(templateItems),
      is_active: true
    };

    await db('shopping_list_templates').insert(template);
    return template as ShoppingListTemplate;
  }

  async getTemplates(userId?: string): Promise<ShoppingListTemplate[]> {
    if (!userId) return [];

    return await db('shopping_list_templates')
      .where({ user_id: userId, is_active: true })
      .orderBy('created_at', 'desc');
  }

  async startShoppingSession(
    cartId: string,
    userId?: string,
    sessionId?: string
  ): Promise<ShoppingSession | null> {
    const cart = await this.getCart(cartId, userId, sessionId);
    if (!cart) return null;

    const estimatedTotal = await this.calculateCartTotal(cartId);

    const session = {
      id: uuidv4(),
      cart_id: cartId,
      user_id: userId,
      started_at: new Date(),
      planned_total: estimatedTotal,
      stores_visited: JSON.stringify([]),
      items_purchased: JSON.stringify([]),
      status: 'planning' as const
    };

    await db('shopping_sessions').insert(session);
    return session as ShoppingSession;
  }

  async completeShoppingSession(
    sessionId: string,
    completionData: {
      actual_total?: number;
      items_purchased?: any[];
      stores_visited?: string[];
      notes?: string;
    },
    userId?: string
  ): Promise<ShoppingSession | null> {
    const session = await db('shopping_sessions')
      .where('id', sessionId)
      .first();

    if (!session || (userId && session.user_id !== userId)) return null;

    const savings = session.planned_total && completionData.actual_total 
      ? session.planned_total - completionData.actual_total 
      : null;

    await db('shopping_sessions')
      .where('id', sessionId)
      .update({
        completed_at: new Date(),
        actual_total: completionData.actual_total,
        savings_achieved: savings,
        stores_visited: JSON.stringify(completionData.stores_visited || []),
        items_purchased: JSON.stringify(completionData.items_purchased || []),
        notes: completionData.notes,
        status: 'completed'
      });

    return await db('shopping_sessions').where('id', sessionId).first();
  }

  private async getCartItems(cartId: string): Promise<ShoppingCartItem[]> {
    const items = await db('shopping_cart_items')
      .select('shopping_cart_items.*', 'products.name as product_name', 'products.brand', 'products.image_url')
      .leftJoin('products', 'shopping_cart_items.product_id', 'products.id')
      .where('cart_id', cartId)
      .orderBy('created_at', 'asc');

    // Parse JSON fields and add current prices
    for (const item of items) {
      item.preferred_stores = JSON.parse(item.preferred_stores || '[]');
      
      // Get current best price
      try {
        const prices = await this.priceComparisonService.getProductPrices(item.product_id);
        item.current_prices = prices.slice(0, 3); // Top 3 prices
      } catch (error) {
        logger.error(`Error getting current prices for item ${item.id}:`, error);
        item.current_prices = [];
      }
    }

    return items;
  }

  private async getCartItem(itemId: string): Promise<ShoppingCartItem | null> {
    const item = await db('shopping_cart_items')
      .select('shopping_cart_items.*', 'products.name as product_name', 'products.brand', 'products.image_url')
      .leftJoin('products', 'shopping_cart_items.product_id', 'products.id')
      .where('shopping_cart_items.id', itemId)
      .first();

    if (!item) return null;

    item.preferred_stores = JSON.parse(item.preferred_stores || '[]');
    
    try {
      const prices = await this.priceComparisonService.getProductPrices(item.product_id);
      item.current_prices = prices.slice(0, 3);
    } catch (error) {
      item.current_prices = [];
    }

    return item;
  }

  private async updateCartEstimatedTotal(cartId: string): Promise<void> {
    const total = await this.calculateCartTotal(cartId);
    
    await db('shopping_carts')
      .where('id', cartId)
      .update({
        estimated_total: total,
        updated_at: new Date()
      });
  }

  private async calculateCartTotal(cartId: string): Promise<number> {
    const items = await this.getCartItems(cartId);
    let total = 0;

    for (const item of items) {
      if (item.current_prices && item.current_prices.length > 0) {
        const bestPrice = item.current_prices[0].price;
        total += bestPrice * item.quantity;
      } else if (item.price_when_added) {
        total += item.price_when_added * item.quantity;
      }
    }

    return total;
  }

  private async storePriceHistory(itemId: string, priceData: any): Promise<void> {
    await db('cart_item_price_history').insert({
      id: uuidv4(),
      cart_item_id: itemId,
      store_id: priceData.store_id,
      price: priceData.price,
      currency: priceData.currency,
      in_stock: priceData.in_stock,
      recorded_at: new Date()
    });
  }

  private calculatePotentialSavings(storeData: Record<string, any>): number {
    const storeTotals = Object.values(storeData).map((store: any) => store.total_price);
    if (storeTotals.length < 2) return 0;
    
    const cheapest = Math.min(...storeTotals);
    const mostExpensive = Math.max(...storeTotals);
    
    return mostExpensive - cheapest;
  }

  private async clearCartCache(cartId: string): Promise<void> {
    try {
      await redis.del(`cart:${cartId}`);
      await redis.del(`cart:items:${cartId}`);
      await redis.del(`cart:grouped:${cartId}`);
    } catch (error) {
      logger.error('Error clearing cart cache:', error);
    }
  }
}
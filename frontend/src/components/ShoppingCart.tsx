import React, { useState, useEffect } from 'react';
import { Plus, Minus, Trash2, ShoppingBag, Store, RefreshCw, Share2, Save, Timer } from 'lucide-react';
import { api } from '../services/api';

interface Product {
  id: string;
  name: string;
  brand?: string;
  image_url?: string;
}

interface CartItem {
  id: string;
  product_id: string;
  quantity: number;
  notes?: string;
  is_completed: boolean;
  priority: number;
  price_when_added?: number;
  current_prices?: Array<{
    store_id: string;
    store_name: string;
    price: number;
    currency: string;
    in_stock: boolean;
  }>;
  product?: Product;
}

interface Cart {
  id: string;
  name: string;
  description?: string;
  type: 'grocery' | 'electronics' | 'general' | 'wishlist';
  estimated_total?: number;
  preferred_currency: string;
  last_price_refresh?: string;
  items?: CartItem[];
}

interface StoreGroup {
  store_id: string;
  store_name: string;
  items: Array<CartItem & { current_price: number; availability: boolean }>;
  total_price: number;
  total_items: number;
}

interface ShoppingCartProps {
  cartId?: string;
  onCartChange?: (cart: Cart) => void;
}

export const ShoppingCart: React.FC<ShoppingCartProps> = ({ cartId, onCartChange }) => {
  const [cart, setCart] = useState<Cart | null>(null);
  const [groupedByStore, setGroupedByStore] = useState<Record<string, StoreGroup>>({});
  const [loading, setLoading] = useState(false);
  const [refreshing, setPricesRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'stores'>('list');

  useEffect(() => {
    if (cartId) {
      loadCart();
    }
  }, [cartId]);

  const loadCart = async () => {
    if (!cartId) return;
    
    setLoading(true);
    try {
      const response = await api.get(`/cart/${cartId}`);
      const cartData = response.data.data;
      setCart(cartData);
      onCartChange?.(cartData);
      
      if (viewMode === 'stores') {
        loadStoreGrouping();
      }
    } catch (error) {
      console.error('Error loading cart:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStoreGrouping = async () => {
    if (!cartId) return;
    
    try {
      const response = await api.get(`/cart/${cartId}/grouped-by-stores`);
      setGroupedByStore(response.data.data.stores);
    } catch (error) {
      console.error('Error loading store grouping:', error);
    }
  };

  const updateItemQuantity = async (itemId: string, newQuantity: number) => {
    if (!cartId || newQuantity < 0) return;
    
    try {
      if (newQuantity === 0) {
        await api.delete(`/cart/${cartId}/items/${itemId}`);
      } else {
        await api.put(`/cart/${cartId}/items/${itemId}`, { quantity: newQuantity });
      }
      loadCart();
    } catch (error) {
      console.error('Error updating item quantity:', error);
    }
  };

  const toggleItemComplete = async (itemId: string) => {
    if (!cartId) return;
    
    try {
      await api.patch(`/cart/${cartId}/items/${itemId}/complete`);
      loadCart();
    } catch (error) {
      console.error('Error toggling item completion:', error);
    }
  };

  const removeItem = async (itemId: string) => {
    if (!cartId) return;
    
    try {
      await api.delete(`/cart/${cartId}/items/${itemId}`);
      loadCart();
    } catch (error) {
      console.error('Error removing item:', error);
    }
  };

  const refreshPrices = async () => {
    if (!cartId) return;
    
    setPricesRefreshing(true);
    try {
      const response = await api.post(`/cart/${cartId}/refresh-prices`);
      const result = response.data.data;
      
      // Show savings notification
      if (result.total_savings > 0) {
        alert(`Price refresh complete! Potential savings: €${result.total_savings.toFixed(2)}`);
      }
      
      loadCart();
      if (viewMode === 'stores') {
        loadStoreGrouping();
      }
    } catch (error) {
      console.error('Error refreshing prices:', error);
    } finally {
      setPricesRefreshing(false);
    }
  };

  const shareCart = async () => {
    if (!cartId) return;
    
    try {
      const response = await api.post(`/cart/${cartId}/share`);
      const shareToken = response.data.data.shareToken;
      const shareUrl = `${window.location.origin}/shared/${shareToken}`;
      
      await navigator.clipboard.writeText(shareUrl);
      alert('Share link copied to clipboard!');
    } catch (error) {
      console.error('Error sharing cart:', error);
    }
  };

  const saveAsTemplate = async () => {
    if (!cartId || !cart) return;
    
    const templateName = prompt('Enter template name:', `${cart.name} Template`);
    if (!templateName) return;
    
    try {
      await api.post(`/cart/${cartId}/save-as-template`, { name: templateName });
      alert('Cart saved as template!');
    } catch (error) {
      console.error('Error saving template:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading cart...</span>
      </div>
    );
  }

  if (!cart) {
    return (
      <div className="text-center p-8">
        <ShoppingBag className="mx-auto h-12 w-12 text-gray-400 mb-4" />
        <p className="text-gray-500">No cart selected</p>
      </div>
    );
  }

  const completedItems = cart.items?.filter(item => item.is_completed).length || 0;
  const totalItems = cart.items?.length || 0;

  return (
    <div className="bg-white rounded-lg shadow-lg">
      {/* Header */}
      <div className="p-6 border-b">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{cart.name}</h2>
            {cart.description && (
              <p className="text-gray-600 mt-1">{cart.description}</p>
            )}
            <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
              <span>{totalItems} items</span>
              <span>{completedItems} completed</span>
              {cart.estimated_total && (
                <span className="font-semibold text-green-600">
                  €{cart.estimated_total.toFixed(2)}
                </span>
              )}
            </div>
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={refreshPrices}
              disabled={refreshing}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh Prices'}
            </button>
            
            <button
              onClick={shareCart}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              <Share2 className="h-4 w-4" />
              Share
            </button>
            
            <button
              onClick={saveAsTemplate}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              <Save className="h-4 w-4" />
              Save Template
            </button>
          </div>
        </div>
        
        {/* Last refresh info */}
        {cart.last_price_refresh && (
          <div className="flex items-center gap-2 mt-3 text-sm text-gray-500">
            <Timer className="h-4 w-4" />
            <span>
              Last price refresh: {new Date(cart.last_price_refresh).toLocaleString()}
            </span>
          </div>
        )}
        
        {/* View mode toggle */}
        <div className="flex gap-2 mt-4">
          <button
            onClick={() => setViewMode('list')}
            className={`px-3 py-1 rounded ${
              viewMode === 'list' 
                ? 'bg-blue-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            List View
          </button>
          <button
            onClick={() => {
              setViewMode('stores');
              if (Object.keys(groupedByStore).length === 0) {
                loadStoreGrouping();
              }
            }}
            className={`px-3 py-1 rounded ${
              viewMode === 'stores' 
                ? 'bg-blue-600 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            By Store
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {viewMode === 'list' ? (
          <ItemListView 
            items={cart.items || []}
            onQuantityChange={updateItemQuantity}
            onToggleComplete={toggleItemComplete}
            onRemoveItem={removeItem}
          />
        ) : (
          <StoreGroupView stores={groupedByStore} />
        )}
      </div>
    </div>
  );
};

interface ItemListViewProps {
  items: CartItem[];
  onQuantityChange: (itemId: string, quantity: number) => void;
  onToggleComplete: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
}

const ItemListView: React.FC<ItemListViewProps> = ({
  items,
  onQuantityChange,
  onToggleComplete,
  onRemoveItem
}) => {
  if (items.length === 0) {
    return (
      <div className="text-center py-8">
        <ShoppingBag className="mx-auto h-12 w-12 text-gray-400 mb-4" />
        <p className="text-gray-500">Your cart is empty</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <div
          key={item.id}
          className={`flex items-center gap-4 p-4 rounded-lg border ${
            item.is_completed ? 'bg-gray-50 opacity-75' : 'bg-white'
          }`}
        >
          <input
            type="checkbox"
            checked={item.is_completed}
            onChange={() => onToggleComplete(item.id)}
            className="h-5 w-5 text-blue-600 rounded"
          />
          
          {item.product?.image_url && (
            <img
              src={item.product.image_url}
              alt={item.product.name}
              className="h-16 w-16 object-cover rounded-lg"
            />
          )}
          
          <div className="flex-1">
            <h3 className={`font-medium ${item.is_completed ? 'line-through text-gray-500' : ''}`}>
              {item.product?.name || 'Unknown Product'}
            </h3>
            {item.product?.brand && (
              <p className="text-sm text-gray-500">{item.product.brand}</p>
            )}
            {item.notes && (
              <p className="text-sm text-gray-600 mt-1">{item.notes}</p>
            )}
            
            {/* Current prices */}
            {item.current_prices && item.current_prices.length > 0 && (
              <div className="mt-2">
                <div className="flex items-center gap-4">
                  <span className="text-lg font-semibold text-green-600">
                    €{item.current_prices[0].price.toFixed(2)}
                  </span>
                  <span className="text-sm text-gray-500">
                    at {item.current_prices[0].store_name}
                  </span>
                  {item.price_when_added && item.price_when_added > item.current_prices[0].price && (
                    <span className="text-sm text-red-600">
                      Save €{(item.price_when_added - item.current_prices[0].price).toFixed(2)}
                    </span>
                  )}
                </div>
                {item.current_prices.length > 1 && (
                  <details className="mt-1">
                    <summary className="text-sm text-blue-600 cursor-pointer">
                      Show {item.current_prices.length - 1} more prices
                    </summary>
                    <div className="mt-2 space-y-1">
                      {item.current_prices.slice(1).map((price, idx) => (
                        <div key={idx} className="flex justify-between text-sm">
                          <span>{price.store_name}</span>
                          <span>€{price.price.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}
          </div>
          
          {/* Quantity controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => onQuantityChange(item.id, item.quantity - 1)}
              className="p-1 rounded-full hover:bg-gray-200"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center">{item.quantity}</span>
            <button
              onClick={() => onQuantityChange(item.id, item.quantity + 1)}
              className="p-1 rounded-full hover:bg-gray-200"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          
          <button
            onClick={() => onRemoveItem(item.id)}
            className="p-2 text-red-600 hover:bg-red-50 rounded-full"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

interface StoreGroupViewProps {
  stores: Record<string, StoreGroup>;
}

const StoreGroupView: React.FC<StoreGroupViewProps> = ({ stores }) => {
  const storeEntries = Object.entries(stores);

  if (storeEntries.length === 0) {
    return (
      <div className="text-center py-8">
        <Store className="mx-auto h-12 w-12 text-gray-400 mb-4" />
        <p className="text-gray-500">No store data available</p>
        <p className="text-sm text-gray-400 mt-1">Try refreshing prices first</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {storeEntries.map(([storeId, storeData]) => (
        <div key={storeId} className="border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Store className="h-6 w-6 text-blue-600" />
              <div>
                <h3 className="text-lg font-semibold">{storeData.store_name}</h3>
                <p className="text-sm text-gray-500">
                  {storeData.total_items} items • €{storeData.total_price.toFixed(2)} total
                </p>
              </div>
            </div>
          </div>
          
          <div className="space-y-3">
            {storeData.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-b-0">
                <div className="flex items-center gap-3">
                  {item.product?.image_url && (
                    <img
                      src={item.product.image_url}
                      alt={item.product.name}
                      className="h-10 w-10 object-cover rounded"
                    />
                  )}
                  <div>
                    <p className="font-medium">{item.product?.name}</p>
                    <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                  </div>
                </div>
                
                <div className="text-right">
                  <p className="font-semibold">€{item.current_price.toFixed(2)}</p>
                  <p className="text-sm text-gray-500">
                    €{(item.current_price * item.quantity).toFixed(2)} total
                  </p>
                  {!item.availability && (
                    <p className="text-xs text-red-500">Out of stock</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
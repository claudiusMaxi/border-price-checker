import React, { useState, useEffect } from 'react';
import { Plus, ShoppingCart as CartIcon, Template, List, Settings } from 'lucide-react';
import { api } from '../services/api';
import { ShoppingCart } from './ShoppingCart';

interface Cart {
  id: string;
  name: string;
  description?: string;
  type: 'grocery' | 'electronics' | 'general' | 'wishlist';
  estimated_total?: number;
  preferred_currency: string;
  updated_at: string;
  items?: any[];
}

interface Template {
  id: string;
  name: string;
  description?: string;
  frequency: string;
  items: any[];
}

export const ShoppingCartManager: React.FC = () => {
  const [carts, setCarts] = useState<Cart[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedCartId, setSelectedCartId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'carts' | 'templates'>('carts');
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);

  useEffect(() => {
    loadCarts();
    loadTemplates();
  }, []);

  const loadCarts = async () => {
    try {
      const response = await api.get('/cart');
      setCarts(response.data.data);
    } catch (error) {
      console.error('Error loading carts:', error);
    }
  };

  const loadTemplates = async () => {
    try {
      const response = await api.get('/cart/templates/list');
      setTemplates(response.data.data);
    } catch (error) {
      console.error('Error loading templates:', error);
    } finally {
      setLoading(false);
    }
  };

  const createCart = async (cartData: Partial<Cart>) => {
    try {
      const response = await api.post('/cart', cartData);
      const newCart = response.data.data;
      setCarts(prev => [newCart, ...prev]);
      setSelectedCartId(newCart.id);
      setShowCreateForm(false);
    } catch (error) {
      console.error('Error creating cart:', error);
    }
  };

  const createCartFromTemplate = async (templateId: string) => {
    try {
      const template = templates.find(t => t.id === templateId);
      const cartName = `${template?.name} - ${new Date().toLocaleDateString()}`;
      
      const response = await api.post(`/cart/from-template/${templateId}`, {
        name: cartName,
        type: 'grocery'
      });
      
      const newCart = response.data.data;
      setCarts(prev => [newCart, ...prev]);
      setSelectedCartId(newCart.id);
      setActiveTab('carts');
    } catch (error) {
      console.error('Error creating cart from template:', error);
    }
  };

  const deleteCart = async (cartId: string) => {
    if (!confirm('Are you sure you want to delete this cart?')) return;
    
    try {
      await api.delete(`/cart/${cartId}`);
      setCarts(prev => prev.filter(cart => cart.id !== cartId));
      
      if (selectedCartId === cartId) {
        setSelectedCartId(null);
      }
    } catch (error) {
      console.error('Error deleting cart:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Loading shopping carts...</span>
      </div>
    );
  }

  return (
    <div className="flex h-full bg-gray-50">
      {/* Sidebar */}
      <div className="w-1/3 bg-white border-r border-gray-200 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-200">
          <h1 className="text-xl font-semibold text-gray-900">Shopping Lists</h1>
          
          {/* Tabs */}
          <div className="flex gap-2 mt-4">
            <button
              onClick={() => setActiveTab('carts')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${
                activeTab === 'carts'
                  ? 'bg-blue-100 text-blue-700'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <List className="h-4 w-4" />
              My Lists ({carts.length})
            </button>
            <button
              onClick={() => setActiveTab('templates')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${
                activeTab === 'templates'
                  ? 'bg-blue-100 text-blue-700'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Template className="h-4 w-4" />
              Templates ({templates.length})
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'carts' ? (
            <CartList
              carts={carts}
              selectedCartId={selectedCartId}
              onSelectCart={setSelectedCartId}
              onDeleteCart={deleteCart}
              onCreateCart={() => setShowCreateForm(true)}
            />
          ) : (
            <TemplateList
              templates={templates}
              onCreateFromTemplate={createCartFromTemplate}
            />
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1">
        {selectedCartId ? (
          <ShoppingCart
            cartId={selectedCartId}
            onCartChange={(cart) => {
              // Update cart in the list
              setCarts(prev => prev.map(c => c.id === cart.id ? { ...c, ...cart } : c));
            }}
          />
        ) : (
          <EmptyState onCreateCart={() => setShowCreateForm(true)} />
        )}
      </div>

      {/* Create Cart Modal */}
      {showCreateForm && (
        <CreateCartModal
          onCreateCart={createCart}
          onClose={() => setShowCreateForm(false)}
        />
      )}
    </div>
  );
};

interface CartListProps {
  carts: Cart[];
  selectedCartId: string | null;
  onSelectCart: (cartId: string) => void;
  onDeleteCart: (cartId: string) => void;
  onCreateCart: () => void;
}

const CartList: React.FC<CartListProps> = ({
  carts,
  selectedCartId,
  onSelectCart,
  onDeleteCart,
  onCreateCart
}) => {
  return (
    <div className="p-4">
      <button
        onClick={onCreateCart}
        className="w-full flex items-center gap-2 p-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-blue-400 hover:text-blue-600 mb-4"
      >
        <Plus className="h-5 w-5" />
        Create New Shopping List
      </button>

      <div className="space-y-2">
        {carts.map((cart) => (
          <div
            key={cart.id}
            className={`p-3 rounded-lg cursor-pointer border ${
              selectedCartId === cart.id
                ? 'bg-blue-50 border-blue-200'
                : 'bg-white border-gray-200 hover:bg-gray-50'
            }`}
            onClick={() => onSelectCart(cart.id)}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="font-medium text-gray-900">{cart.name}</h3>
                {cart.description && (
                  <p className="text-sm text-gray-600 mt-1">{cart.description}</p>
                )}
                <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                  <span>{cart.items?.length || 0} items</span>
                  <span className="capitalize">{cart.type}</span>
                  {cart.estimated_total && (
                    <span className="font-semibold text-green-600">
                      €{cart.estimated_total.toFixed(2)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  Updated {new Date(cart.updated_at).toLocaleDateString()}
                </p>
              </div>
              
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteCart(cart.id);
                }}
                className="text-gray-400 hover:text-red-600 ml-2"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        
        {carts.length === 0 && (
          <div className="text-center py-8">
            <CartIcon className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500">No shopping lists yet</p>
            <p className="text-sm text-gray-400 mt-1">Create your first list to get started</p>
          </div>
        )}
      </div>
    </div>
  );
};

interface TemplateListProps {
  templates: Template[];
  onCreateFromTemplate: (templateId: string) => void;
}

const TemplateList: React.FC<TemplateListProps> = ({ templates, onCreateFromTemplate }) => {
  return (
    <div className="p-4">
      <div className="space-y-2">
        {templates.map((template) => (
          <div
            key={template.id}
            className="p-3 rounded-lg bg-white border border-gray-200 hover:bg-gray-50"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="font-medium text-gray-900">{template.name}</h3>
                {template.description && (
                  <p className="text-sm text-gray-600 mt-1">{template.description}</p>
                )}
                <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                  <span>{template.items?.length || 0} items</span>
                  <span className="capitalize">{template.frequency}</span>
                </div>
              </div>
              
              <button
                onClick={() => onCreateFromTemplate(template.id)}
                className="flex items-center gap-1 px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700"
              >
                <Plus className="h-3 w-3" />
                Use
              </button>
            </div>
          </div>
        ))}
        
        {templates.length === 0 && (
          <div className="text-center py-8">
            <Template className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500">No templates yet</p>
            <p className="text-sm text-gray-400 mt-1">Save a shopping list as a template to reuse it</p>
          </div>
        )}
      </div>
    </div>
  );
};

interface EmptyStateProps {
  onCreateCart: () => void;
}

const EmptyState: React.FC<EmptyStateProps> = ({ onCreateCart }) => {
  return (
    <div className="flex items-center justify-center h-full">
      <div className="text-center">
        <CartIcon className="mx-auto h-24 w-24 text-gray-400 mb-6" />
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">
          Start Your Shopping Journey
        </h2>
        <p className="text-gray-600 mb-8 max-w-md">
          Create shopping lists, compare prices across stores, and save money on your purchases.
        </p>
        <button
          onClick={onCreateCart}
          className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 mx-auto"
        >
          <Plus className="h-5 w-5" />
          Create Your First List
        </button>
      </div>
    </div>
  );
};

interface CreateCartModalProps {
  onCreateCart: (cartData: Partial<Cart>) => void;
  onClose: () => void;
}

const CreateCartModal: React.FC<CreateCartModalProps> = ({ onCreateCart, onClose }) => {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    type: 'grocery' as Cart['type'],
    preferred_currency: 'EUR'
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    
    onCreateCart({
      name: formData.name.trim(),
      description: formData.description.trim() || undefined,
      type: formData.type,
      preferred_currency: formData.preferred_currency
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4">Create Shopping List</h2>
        
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                List Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="e.g., Weekly Groceries"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                rows={2}
                placeholder="Optional description..."
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Type
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value as Cart['type'] }))}
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="grocery">Grocery</option>
                <option value="electronics">Electronics</option>
                <option value="general">General</option>
                <option value="wishlist">Wishlist</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Currency
              </label>
              <select
                value={formData.preferred_currency}
                onChange={(e) => setFormData(prev => ({ ...prev, preferred_currency: e.target.value }))}
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="EUR">EUR (€)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
                <option value="CHF">CHF</option>
              </select>
            </div>
          </div>
          
          <div className="flex gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Create List
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
import React, { useState, useEffect } from 'react';
import { SearchBar } from '@/components/SearchBar';
import { ProductCard } from '@/components/ProductCard';
import { Product, SearchFilters } from '@/types';
import { productApi } from '@/services/api';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';

export const HomePage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchPerformed, setSearchPerformed] = useState(false);

  const handleSearch = async (filters: SearchFilters) => {
    if (!filters.query || filters.query.trim().length < 2) {
      toast.error('Please enter at least 2 characters to search');
      return;
    }

    setLoading(true);
    try {
      const response = await productApi.search(filters);
      setProducts(response.data.data);
      setSearchPerformed(true);
      
      if (response.data.data.length === 0) {
        toast('No products found. Try different keywords or expand your search to more countries.', {
          icon: '🔍',
        });
      }
    } catch (error) {
      console.error('Search error:', error);
      toast.error('Failed to search products. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = (product: Product) => {
    console.log('View details for:', product.name);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-4">
            Border Price Checker
          </h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Compare prices across European borders and save money on your shopping. 
            Find the best deals on products from Germany, Austria, Switzerland and more.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-12"
        >
          <SearchBar onSearch={handleSearch} />
        </motion.div>

        {loading && (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary-600"></div>
          </div>
        )}

        {!loading && searchPerformed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            {products.length > 0 ? (
              <>
                <div className="mb-6 flex justify-between items-center">
                  <h2 className="text-2xl font-bold text-gray-900">
                    Found {products.length} products
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {products.map((product, index) => (
                    <motion.div
                      key={product.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                    >
                      <ProductCard 
                        product={product} 
                        onViewDetails={handleViewDetails}
                      />
                    </motion.div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-20">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-2xl font-semibold text-gray-900 mb-2">
                  No products found
                </h3>
                <p className="text-gray-600 max-w-md mx-auto">
                  Try adjusting your search terms or expanding to more countries. 
                  Make sure to check spelling and try broader keywords.
                </p>
              </div>
            )}
          </motion.div>
        )}

        {!searchPerformed && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="text-center py-20"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
              <div className="text-center">
                <div className="text-4xl mb-4">🔍</div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  Search Products
                </h3>
                <p className="text-gray-600">
                  Find products across multiple European countries with our powerful search
                </p>
              </div>
              
              <div className="text-center">
                <div className="text-4xl mb-4">💰</div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  Compare Prices
                </h3>
                <p className="text-gray-600">
                  See real-time prices from different stores and countries side by side
                </p>
              </div>
              
              <div className="text-center">
                <div className="text-4xl mb-4">🚗</div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  Save Money
                </h3>
                <p className="text-gray-600">
                  Calculate if it's worth traveling to neighboring countries for better deals
                </p>
              </div>
            </div>
            
            <div className="mt-12">
              <p className="text-gray-500 text-lg">
                Start by searching for any product above ⬆️
              </p>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};
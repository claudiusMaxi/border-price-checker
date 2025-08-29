import React from 'react';
import { Product } from '@/types';
import { formatCurrency, getFlagEmoji } from '@/services/api';
import { ShoppingCartIcon, EyeIcon } from '@heroicons/react/24/outline';
import { motion } from 'framer-motion';

interface ProductCardProps {
  product: Product;
  onViewDetails: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onViewDetails }) => {
  const lowestPrice = product.prices.reduce((min, price) => 
    !min || price.price < min.price ? price : min, product.prices[0]
  );

  const highestPrice = product.prices.reduce((max, price) => 
    !max || price.price > max.price ? price : max, product.prices[0]
  );

  const savingsAmount = highestPrice && lowestPrice ? highestPrice.price - lowestPrice.price : 0;
  const savingsPercentage = highestPrice && lowestPrice && highestPrice.price > 0 
    ? ((savingsAmount / highestPrice.price) * 100) 
    : 0;

  return (
    <motion.div
      whileHover={{ y: -4, shadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}
      className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden"
    >
      <div className="relative">
        {product.images.length > 0 && (
          <img
            src={product.images[0]}
            alt={product.name}
            className="w-full h-48 object-cover"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              target.src = 'https://via.placeholder.com/300x200?text=No+Image';
            }}
          />
        )}
        
        {savingsAmount > 0 && (
          <div className="absolute top-2 right-2 bg-success-500 text-white px-2 py-1 rounded-lg text-xs font-semibold">
            Save up to {formatCurrency(savingsAmount, lowestPrice?.currency || 'EUR')}
          </div>
        )}
      </div>

      <div className="p-4">
        <div className="mb-3">
          <h3 className="font-semibold text-gray-900 line-clamp-2 text-lg leading-tight">
            {product.name}
          </h3>
          {product.brand && (
            <p className="text-gray-600 text-sm mt-1">{product.brand}</p>
          )}
        </div>

        <div className="mb-4">
          {lowestPrice && (
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="text-2xl font-bold text-gray-900">
                  {formatCurrency(lowestPrice.price, lowestPrice.currency)}
                </span>
                {lowestPrice.original_price && lowestPrice.original_price > lowestPrice.price && (
                  <span className="text-sm text-gray-500 line-through ml-2">
                    {formatCurrency(lowestPrice.original_price, lowestPrice.currency)}
                  </span>
                )}
              </div>
              <div className="text-right">
                <div className="flex items-center text-xs text-gray-600">
                  {getFlagEmoji(lowestPrice.store.country_code)}
                  <span className="ml-1">{lowestPrice.store.brand}</span>
                </div>
                {savingsPercentage > 0 && (
                  <div className="text-xs text-success-600 font-semibold">
                    {savingsPercentage.toFixed(0)}% cheaper
                  </div>
                )}
              </div>
            </div>
          )}

          {product.prices.length > 1 && (
            <div className="text-sm text-gray-600">
              Available at {product.prices.length} stores
              {highestPrice && lowestPrice && highestPrice.price !== lowestPrice.price && (
                <span className="ml-1">
                  ({formatCurrency(lowestPrice.price, lowestPrice.currency)} - {formatCurrency(highestPrice.price, highestPrice.currency)})
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => onViewDetails(product)}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <EyeIcon className="h-4 w-4" />
            Compare Prices
          </button>
          
          {lowestPrice?.affiliate_url && (
            <a
              href={lowestPrice.affiliate_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              <ShoppingCartIcon className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </motion.div>
  );
};
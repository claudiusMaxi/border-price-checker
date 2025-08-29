import axios from 'axios';
import { Product, SearchFilters, PriceComparison } from '@/types';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const productApi = {
  search: (filters: SearchFilters) => {
    const params = new URLSearchParams();
    
    if (filters.query) params.append('q', filters.query);
    if (filters.countries?.length) params.append('countries', filters.countries.join(','));
    if (filters.category) params.append('category', filters.category);
    if (filters.minPrice) params.append('min_price', filters.minPrice.toString());
    if (filters.maxPrice) params.append('max_price', filters.maxPrice.toString());
    if (filters.brand) params.append('brand', filters.brand);
    if (filters.inStock !== undefined) params.append('in_stock', filters.inStock.toString());
    if (filters.onSale !== undefined) params.append('on_sale', filters.onSale.toString());
    if (filters.sort) params.append('sort', filters.sort);
    if (filters.order) params.append('order', filters.order);

    return api.get<{ success: boolean; data: Product[] }>(`/products/search?${params}`);
  },

  getById: (id: string) => {
    return api.get<{ success: boolean; data: Product }>(`/products/${id}`);
  },

  compare: (id: string, countries?: string[]) => {
    const params = new URLSearchParams();
    if (countries?.length) params.append('countries', countries.join(','));
    
    return api.get<{ success: boolean; data: PriceComparison }>(`/products/${id}/compare?${params}`);
  },
};

export const formatCurrency = (amount: number, currency: string): string => {
  return new Intl.NumberFormat('en-EU', {
    style: 'currency',
    currency: currency,
  }).format(amount);
};

export const formatDistance = (distance: number): string => {
  if (distance < 1) {
    return `${Math.round(distance * 1000)}m`;
  }
  return `${distance.toFixed(1)}km`;
};

export const getFlagEmoji = (countryCode: string): string => {
  const flagMap: { [key: string]: string } = {
    DE: '🇩🇪',
    AT: '🇦🇹',
    CH: '🇨🇭',
    FR: '🇫🇷',
    IT: '🇮🇹',
    ES: '🇪🇸',
    NL: '🇳🇱',
    BE: '🇧🇪',
    PL: '🇵🇱',
    CZ: '🇨🇿',
    HU: '🇭🇺',
  };
  
  return flagMap[countryCode] || '🏳️';
};
export interface Product {
  id: string;
  name: string;
  brand?: string;
  description?: string;
  images: string[];
  category?: {
    name: string;
    slug: string;
  };
  prices: ProductPrice[];
}

export interface ProductPrice {
  id: string;
  price: number;
  currency: string;
  original_price?: number;
  is_on_sale: boolean;
  product_url?: string;
  affiliate_url?: string;
  in_stock: boolean;
  scraped_at: string;
  store: Store;
}

export interface Store {
  id: string;
  name: string;
  brand: string;
  country_code: string;
  latitude?: number;
  longitude?: number;
  is_online_store: boolean;
}

export interface SearchFilters {
  query?: string;
  countries?: string[];
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  brand?: string;
  inStock?: boolean;
  onSale?: boolean;
  sort?: 'price' | 'name' | 'brand' | 'distance';
  order?: 'asc' | 'desc';
}

export interface PriceComparison {
  product: Product;
  prices: {
    store: Store;
    price: ProductPrice;
    savings_amount?: number;
    savings_percentage?: number;
    distance_km?: number;
    total_cost_with_travel?: number;
  }[];
  best_deal: {
    store: Store;
    price: ProductPrice;
    savings_amount: number;
    savings_percentage: number;
  };
}

export interface User {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  country_code: string;
  is_premium: boolean;
  premium_expires_at?: string;
}

export interface PriceAlert {
  id: string;
  product_id: string;
  target_price: number;
  currency: string;
  country_codes: string[];
  is_active: boolean;
  created_at: string;
}
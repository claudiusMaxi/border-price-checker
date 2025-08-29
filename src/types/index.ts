export interface User {
  id: string;
  email: string;
  password_hash: string;
  first_name?: string;
  last_name?: string;
  country_code: string;
  latitude?: number;
  longitude?: number;
  is_premium: boolean;
  premium_expires_at?: Date;
  preferences: Record<string, any>;
  email_alerts: boolean;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

export interface Store {
  id: string;
  name: string;
  brand: string;
  country_code: string;
  website_url?: string;
  affiliate_program?: string;
  scraping_config: Record<string, any>;
  latitude?: number;
  longitude?: number;
  address?: string;
  city?: string;
  postal_code?: string;
  is_online_store: boolean;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parent_id?: string;
  description?: string;
  icon?: string;
  sort_order: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Product {
  id: string;
  name: string;
  brand?: string;
  description?: string;
  ean_code?: string;
  upc_code?: string;
  asin?: string;
  category_id?: string;
  images: string[];
  specifications: Record<string, any>;
  size?: string;
  color?: string;
  weight?: number;
  manufacturer?: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Price {
  id: string;
  product_id: string;
  store_id: string;
  price: number;
  currency: string;
  original_price?: number;
  is_on_sale: boolean;
  discount_percentage?: number;
  product_url?: string;
  affiliate_url?: string;
  in_stock: boolean;
  availability_text?: string;
  scraped_at: Date;
  price_valid_until?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface PriceAlert {
  id: string;
  user_id: string;
  product_id: string;
  target_price: number;
  currency: string;
  country_codes: string[];
  is_active: boolean;
  email_sent: boolean;
  triggered_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface ProductWithPrices extends Product {
  prices: (Price & { store: Store })[];
  category?: Category;
}

export interface PriceComparison {
  product: Product;
  prices: {
    store: Store;
    price: Price;
    distance_km?: number;
    total_cost_with_travel?: number;
  }[];
  best_deal: {
    store: Store;
    price: Price;
    savings_amount?: number;
    savings_percentage?: number;
  };
}

export interface SearchFilters {
  query?: string;
  category_id?: string;
  country_codes?: string[];
  min_price?: number;
  max_price?: number;
  brand?: string;
  in_stock?: boolean;
  on_sale?: boolean;
  sort_by?: 'price' | 'name' | 'brand' | 'distance';
  sort_order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface ScrapingJob {
  id: string;
  store_id: string;
  product_urls: string[];
  status: 'pending' | 'running' | 'completed' | 'failed';
  started_at?: Date;
  completed_at?: Date;
  error_message?: string;
  results_count?: number;
}
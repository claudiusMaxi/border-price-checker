import { db } from '@/config/database';
import { Product, SearchFilters, ProductWithPrices } from '@/types';

export class ProductModel {
  static async findById(id: string): Promise<Product | null> {
    const product = await db('products').where({ id, is_active: true }).first();
    return product || null;
  }

  static async search(filters: SearchFilters): Promise<ProductWithPrices[]> {
    let query = db('products')
      .select(
        'products.*',
        'categories.name as category_name',
        'categories.slug as category_slug'
      )
      .leftJoin('categories', 'products.category_id', 'categories.id')
      .where('products.is_active', true);

    if (filters.query) {
      query = query.where(function() {
        this.where('products.name', 'ilike', `%${filters.query}%`)
            .orWhere('products.brand', 'ilike', `%${filters.query}%`)
            .orWhere('products.description', 'ilike', `%${filters.query}%`);
      });
    }

    if (filters.category_id) {
      query = query.where('products.category_id', filters.category_id);
    }

    if (filters.brand) {
      query = query.where('products.brand', 'ilike', `%${filters.brand}%`);
    }

    if (filters.sort_by) {
      const order = filters.sort_order || 'asc';
      switch (filters.sort_by) {
        case 'name':
          query = query.orderBy('products.name', order);
          break;
        case 'brand':
          query = query.orderBy('products.brand', order);
          break;
        default:
          query = query.orderBy('products.name', 'asc');
      }
    }

    if (filters.limit) {
      query = query.limit(filters.limit);
    }

    if (filters.offset) {
      query = query.offset(filters.offset);
    }

    const products = await query;

    const productsWithPrices = await Promise.all(
      products.map(async (product) => {
        const prices = await this.getLatestPrices(product.id, filters.country_codes);
        return {
          ...product,
          prices,
          category: product.category_name ? {
            name: product.category_name,
            slug: product.category_slug,
          } : undefined,
        };
      })
    );

    return productsWithPrices;
  }

  static async getLatestPrices(productId: string, countryCodes?: string[]) {
    let query = db('prices')
      .select(
        'prices.*',
        'stores.name as store_name',
        'stores.brand as store_brand',
        'stores.country_code',
        'stores.latitude',
        'stores.longitude',
        'stores.is_online_store'
      )
      .join('stores', 'prices.store_id', 'stores.id')
      .where('prices.product_id', productId)
      .where('stores.is_active', true)
      .whereIn('prices.id', function() {
        this.select(db.raw('max(id)'))
            .from('prices as p2')
            .where('p2.product_id', productId)
            .groupBy('p2.store_id');
      });

    if (countryCodes && countryCodes.length > 0) {
      query = query.whereIn('stores.country_code', countryCodes);
    }

    const results = await query.orderBy('prices.price', 'asc');

    return results.map(row => ({
      ...row,
      store: {
        id: row.store_id,
        name: row.store_name,
        brand: row.store_brand,
        country_code: row.country_code,
        latitude: row.latitude,
        longitude: row.longitude,
        is_online_store: row.is_online_store,
      }
    }));
  }

  static async create(productData: Partial<Product>): Promise<Product> {
    const [product] = await db('products').insert(productData).returning('*');
    return product;
  }

  static async update(id: string, updates: Partial<Product>): Promise<Product | null> {
    const [product] = await db('products')
      .where({ id })
      .update({ ...updates, updated_at: db.fn.now() })
      .returning('*');
    return product || null;
  }

  static async delete(id: string): Promise<boolean> {
    const result = await db('products')
      .where({ id })
      .update({ is_active: false, updated_at: db.fn.now() });
    return result > 0;
  }
}
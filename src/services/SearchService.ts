import { esClient, ES_INDICES } from '@/config/elasticsearch';
import { SearchFilters, Product, ProductWithPrices } from '@/types';
import { db } from '@/config/database';
import { cacheService, Cacheable } from './CacheService';

export interface ElasticSearchResult {
  products: ProductWithPrices[];
  total: number;
  aggregations?: any;
  suggestions?: string[];
}

export interface SearchAggregations {
  brands: Array<{ key: string; doc_count: number }>;
  categories: Array<{ key: string; doc_count: number }>;
  countries: Array<{ key: string; doc_count: number }>;
  price_ranges: Array<{ key: string; doc_count: number; from?: number; to?: number }>;
}

export class SearchService {
  async indexProduct(product: Product): Promise<void> {
    try {
      await esClient.index({
        index: ES_INDICES.PRODUCTS,
        id: product.id,
        document: {
          ...product,
          suggest: {
            input: [
              product.name,
              product.brand,
              ...(product.name.split(' ')),
            ].filter(Boolean),
            contexts: {
              category: [product.category?.slug || 'unknown']
            }
          }
        }
      });
    } catch (error) {
      console.error('Failed to index product:', error);
    }
  }

  async indexPrice(price: any, product: Product, store: any): Promise<void> {
    try {
      await esClient.index({
        index: ES_INDICES.PRICES,
        id: price.id,
        document: {
          ...price,
          store_name: store.name,
          store_brand: store.brand,
          store_country: store.country_code,
          store_type: store.is_online_store ? 'online' : 'physical',
          store_location: store.latitude && store.longitude ? {
            lat: store.latitude,
            lon: store.longitude
          } : null,
          product_name: product.name,
          product_brand: product.brand,
          product_category: product.category?.slug,
        }
      });
    } catch (error) {
      console.error('Failed to index price:', error);
    }
  }

  @Cacheable({ ttl: 300, namespace: 'product_search' })
  async searchProducts(filters: SearchFilters): Promise<ElasticSearchResult> {
    try {
      const query = this.buildElasticsearchQuery(filters);
      
      const response = await esClient.search({
        index: ES_INDICES.PRODUCTS,
        ...query
      });

      const productIds = response.hits.hits.map((hit: any) => hit._id);
      
      if (productIds.length === 0) {
        return {
          products: [],
          total: 0,
          aggregations: this.parseAggregations(response.aggregations),
          suggestions: []
        };
      }

      // Get full product data with prices from database
      const products = await this.getProductsWithPrices(productIds, filters.country_codes);

      return {
        products,
        total: (response.hits.total as any)?.value || 0,
        aggregations: this.parseAggregations(response.aggregations),
        suggestions: await this.generateSuggestions(filters.query || '')
      };
    } catch (error) {
      console.error('Elasticsearch search error:', error);
      // Fallback to database search
      return await this.fallbackDatabaseSearch(filters);
    }
  }

  private buildElasticsearchQuery(filters: SearchFilters) {
    const must: any[] = [];
    const filter: any[] = [];
    const should: any[] = [];

    // Text search
    if (filters.query) {
      must.push({
        multi_match: {
          query: filters.query,
          fields: [
            'name^3',
            'brand^2', 
            'description',
            'manufacturer'
          ],
          type: 'best_fields',
          fuzziness: 'AUTO',
          prefix_length: 1
        }
      });

      // Boost exact matches
      should.push({
        match_phrase: {
          name: {
            query: filters.query,
            boost: 5
          }
        }
      });
    }

    // Filters
    filter.push({ term: { is_active: true } });

    if (filters.category_id) {
      filter.push({ term: { category_id: filters.category_id } });
    }

    if (filters.brand) {
      filter.push({ term: { 'brand.raw': filters.brand } });
    }

    // Build the complete query
    const query = {
      size: filters.limit || 20,
      from: filters.offset || 0,
      query: {
        bool: {
          must,
          filter,
          should,
          minimum_should_match: should.length > 0 ? 1 : 0
        }
      },
      sort: this.buildSortClause(filters),
      aggs: this.buildAggregations(filters),
      highlight: {
        fields: {
          name: {},
          description: {}
        }
      }
    };

    return query;
  }

  private buildSortClause(filters: SearchFilters) {
    const sort: any[] = [];

    switch (filters.sort_by) {
      case 'name':
        sort.push({ 'name.raw': { order: filters.sort_order || 'asc' } });
        break;
      case 'brand':
        sort.push({ 'brand.raw': { order: filters.sort_order || 'asc' } });
        break;
      case 'price':
        // This would require joining with price data
        sort.push({ _score: { order: 'desc' } });
        break;
      default:
        sort.push(
          { _score: { order: 'desc' } },
          { 'name.raw': { order: 'asc' } }
        );
    }

    return sort;
  }

  private buildAggregations(filters: SearchFilters) {
    return {
      brands: {
        terms: {
          field: 'brand.raw',
          size: 20
        }
      },
      categories: {
        terms: {
          field: 'category_name',
          size: 20
        }
      },
      manufacturers: {
        terms: {
          field: 'manufacturer',
          size: 10
        }
      }
    };
  }

  private parseAggregations(aggregations: any): SearchAggregations {
    if (!aggregations) {
      return {
        brands: [],
        categories: [],
        countries: [],
        price_ranges: []
      };
    }

    return {
      brands: aggregations.brands?.buckets || [],
      categories: aggregations.categories?.buckets || [],
      countries: aggregations.countries?.buckets || [],
      price_ranges: aggregations.price_ranges?.buckets || []
    };
  }

  private async getProductsWithPrices(
    productIds: string[], 
    countryCodes?: string[]
  ): Promise<ProductWithPrices[]> {
    // Get products from database
    let query = db('products')
      .select(
        'products.*',
        'categories.name as category_name',
        'categories.slug as category_slug'
      )
      .leftJoin('categories', 'products.category_id', 'categories.id')
      .whereIn('products.id', productIds)
      .where('products.is_active', true);

    const products = await query;

    // Get latest prices for each product
    const productsWithPrices = await Promise.all(
      products.map(async (product) => {
        let priceQuery = db('prices')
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
          .where('prices.product_id', product.id)
          .where('stores.is_active', true)
          .whereIn('prices.id', function() {
            this.select(db.raw('max(id)'))
                .from('prices as p2')
                .where('p2.product_id', product.id)
                .groupBy('p2.store_id');
          });

        if (countryCodes && countryCodes.length > 0) {
          priceQuery = priceQuery.whereIn('stores.country_code', countryCodes);
        }

        const prices = await priceQuery.orderBy('prices.price', 'asc');

        return {
          ...product,
          category: product.category_name ? {
            name: product.category_name,
            slug: product.category_slug,
          } : undefined,
          prices: prices.map(price => ({
            ...price,
            store: {
              id: price.store_id,
              name: price.store_name,
              brand: price.store_brand,
              country_code: price.country_code,
              latitude: price.latitude,
              longitude: price.longitude,
              is_online_store: price.is_online_store,
            }
          }))
        };
      })
    );

    return productsWithPrices;
  }

  async generateSuggestions(query: string): Promise<string[]> {
    if (!query || query.length < 2) return [];

    try {
      const response = await esClient.search({
        index: ES_INDICES.PRODUCTS,
        suggest: {
          name_suggest: {
            prefix: query,
            completion: {
              field: 'name.suggest',
              size: 5,
              contexts: {
                category: ['electronics', 'health-beauty', 'groceries']
              }
            }
          }
        }
      });

      const suggestions = response.suggest?.name_suggest?.[0]?.options || [];
      return suggestions.map((option: any) => option.text);
    } catch (error) {
      console.error('Suggestion generation error:', error);
      return [];
    }
  }

  async searchSimilarProducts(productId: string, limit: number = 5): Promise<Product[]> {
    try {
      const product = await db('products').where('id', productId).first();
      if (!product) return [];

      const response = await esClient.search({
        index: ES_INDICES.PRODUCTS,
        query: {
          more_like_this: {
            fields: ['name', 'brand', 'description'],
            like: [
              {
                _index: ES_INDICES.PRODUCTS,
                _id: productId
              }
            ],
            min_term_freq: 1,
            min_doc_freq: 1,
            minimum_should_match: '30%'
          }
        },
        size: limit
      });

      const productIds = response.hits.hits.map((hit: any) => hit._id);
      return await db('products').whereIn('id', productIds);
    } catch (error) {
      console.error('Similar products search error:', error);
      return [];
    }
  }

  private async fallbackDatabaseSearch(filters: SearchFilters): Promise<ElasticSearchResult> {
    // Fallback to original database search when Elasticsearch fails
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

    if (filters.limit) {
      query = query.limit(filters.limit);
    }

    if (filters.offset) {
      query = query.offset(filters.offset);
    }

    const products = await query.orderBy('products.name', 'asc');
    const productsWithPrices = await this.getProductsWithPrices(
      products.map(p => p.id),
      filters.country_codes
    );

    return {
      products: productsWithPrices,
      total: productsWithPrices.length,
      aggregations: {
        brands: [],
        categories: [],
        countries: [],
        price_ranges: []
      },
      suggestions: []
    };
  }

  async bulkIndexProducts(products: Product[]): Promise<void> {
    if (products.length === 0) return;

    const body = products.flatMap(product => [
      { index: { _index: ES_INDICES.PRODUCTS, _id: product.id } },
      {
        ...product,
        suggest: {
          input: [
            product.name,
            product.brand,
            ...(product.name.split(' ')),
          ].filter(Boolean),
          contexts: {
            category: [product.category?.slug || 'unknown']
          }
        }
      }
    ]);

    try {
      await esClient.bulk({ body });
      console.log(`✅ Bulk indexed ${products.length} products`);
    } catch (error) {
      console.error('Bulk indexing error:', error);
    }
  }

  async reindexAllProducts(): Promise<void> {
    console.log('🔄 Starting product reindexing...');
    
    try {
      // Delete existing index
      await esClient.indices.delete({ 
        index: ES_INDICES.PRODUCTS,
        ignore_unavailable: true
      });

      // Recreate index (handled by initialization)
      await require('@/config/elasticsearch').initializeElasticsearch();

      // Get all products in batches
      const batchSize = 1000;
      let offset = 0;
      let hasMore = true;

      while (hasMore) {
        const products = await db('products')
          .select('*')
          .where('is_active', true)
          .limit(batchSize)
          .offset(offset);

        if (products.length === 0) {
          hasMore = false;
        } else {
          await this.bulkIndexProducts(products);
          offset += batchSize;
          console.log(`📦 Indexed ${offset} products`);
        }
      }

      console.log('✅ Product reindexing completed');
    } catch (error) {
      console.error('❌ Reindexing failed:', error);
    }
  }

  async trackSearchEvent(
    query: string,
    filters: SearchFilters,
    resultsCount: number,
    userId?: string
  ): Promise<void> {
    try {
      await esClient.index({
        index: ES_INDICES.ANALYTICS,
        document: {
          timestamp: new Date(),
          event_type: 'search',
          user_id: userId,
          search_query: query,
          filters: filters,
          results_count: resultsCount,
          country_code: filters.country_codes?.[0] || 'unknown'
        }
      });
    } catch (error) {
      console.error('Failed to track search event:', error);
    }
  }
}

export const searchService = new SearchService();
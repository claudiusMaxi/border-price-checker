import { redisClient } from '@/config/redis';
import { createHash } from 'crypto';

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  namespace?: string;
  compress?: boolean;
  version?: string; // For cache invalidation
}

export class CacheService {
  private static instance: CacheService;
  private defaultTtl = 3600; // 1 hour
  private keyPrefix = 'bpc:'; // Border Price Checker prefix

  public static getInstance(): CacheService {
    if (!CacheService.instance) {
      CacheService.instance = new CacheService();
    }
    return CacheService.instance;
  }

  private generateKey(key: string, namespace?: string, version?: string): string {
    const parts = [this.keyPrefix];
    
    if (namespace) parts.push(namespace);
    if (version) parts.push(version);
    
    parts.push(key);
    
    return parts.join(':');
  }

  private hashKey(data: any): string {
    return createHash('md5').update(JSON.stringify(data)).digest('hex');
  }

  async get<T = any>(key: string, options: CacheOptions = {}): Promise<T | null> {
    try {
      const fullKey = this.generateKey(key, options.namespace, options.version);
      const cached = await redisClient.get(fullKey);
      
      if (!cached) return null;

      let data = cached;
      
      if (options.compress) {
        // In a real implementation, you'd use a compression library like zlib
        // For now, we'll just parse the JSON
      }
      
      return JSON.parse(data);
    } catch (error) {
      console.error('Cache get error:', error);
      return null;
    }
  }

  async set<T = any>(
    key: string, 
    value: T, 
    options: CacheOptions = {}
  ): Promise<boolean> {
    try {
      const fullKey = this.generateKey(key, options.namespace, options.version);
      const ttl = options.ttl || this.defaultTtl;
      
      let data = JSON.stringify(value);
      
      if (options.compress) {
        // Compress large payloads
      }
      
      await redisClient.setEx(fullKey, ttl, data);
      return true;
    } catch (error) {
      console.error('Cache set error:', error);
      return false;
    }
  }

  async mget<T = any>(keys: string[], options: CacheOptions = {}): Promise<(T | null)[]> {
    try {
      const fullKeys = keys.map(key => 
        this.generateKey(key, options.namespace, options.version)
      );
      
      const results = await redisClient.mGet(fullKeys);
      
      return results.map(result => {
        if (!result) return null;
        try {
          return JSON.parse(result);
        } catch {
          return null;
        }
      });
    } catch (error) {
      console.error('Cache mget error:', error);
      return keys.map(() => null);
    }
  }

  async mset<T = any>(
    items: Array<{ key: string; value: T }>, 
    options: CacheOptions = {}
  ): Promise<boolean> {
    try {
      const ttl = options.ttl || this.defaultTtl;
      const pipeline = redisClient.multi();
      
      for (const item of items) {
        const fullKey = this.generateKey(item.key, options.namespace, options.version);
        const data = JSON.stringify(item.value);
        pipeline.setEx(fullKey, ttl, data);
      }
      
      await pipeline.exec();
      return true;
    } catch (error) {
      console.error('Cache mset error:', error);
      return false;
    }
  }

  async del(key: string, options: CacheOptions = {}): Promise<boolean> {
    try {
      const fullKey = this.generateKey(key, options.namespace, options.version);
      await redisClient.del(fullKey);
      return true;
    } catch (error) {
      console.error('Cache del error:', error);
      return false;
    }
  }

  async invalidatePattern(pattern: string, namespace?: string): Promise<number> {
    try {
      const fullPattern = this.generateKey(pattern, namespace);
      const keys = await redisClient.keys(fullPattern);
      
      if (keys.length === 0) return 0;
      
      await redisClient.del(keys);
      return keys.length;
    } catch (error) {
      console.error('Cache pattern invalidation error:', error);
      return 0;
    }
  }

  async exists(key: string, options: CacheOptions = {}): Promise<boolean> {
    try {
      const fullKey = this.generateKey(key, options.namespace, options.version);
      const result = await redisClient.exists(fullKey);
      return result === 1;
    } catch (error) {
      console.error('Cache exists error:', error);
      return false;
    }
  }

  async increment(key: string, by: number = 1, options: CacheOptions = {}): Promise<number> {
    try {
      const fullKey = this.generateKey(key, options.namespace, options.version);
      const result = await redisClient.incrBy(fullKey, by);
      
      if (options.ttl) {
        await redisClient.expire(fullKey, options.ttl);
      }
      
      return result;
    } catch (error) {
      console.error('Cache increment error:', error);
      return 0;
    }
  }

  // Specialized caching methods for our application
  
  async cacheProductSearch(
    filters: any, 
    results: any[], 
    ttl: number = 600 // 10 minutes
  ): Promise<void> {
    const key = this.hashKey(filters);
    await this.set(key, results, { 
      namespace: 'product_search', 
      ttl,
      version: '1.0' 
    });
  }

  async getCachedProductSearch(filters: any): Promise<any[] | null> {
    const key = this.hashKey(filters);
    return await this.get(key, { 
      namespace: 'product_search', 
      version: '1.0' 
    });
  }

  async cachePriceComparison(
    productId: string, 
    comparison: any, 
    ttl: number = 300 // 5 minutes
  ): Promise<void> {
    await this.set(productId, comparison, { 
      namespace: 'price_comparison', 
      ttl,
      version: '1.0' 
    });
  }

  async getCachedPriceComparison(productId: string): Promise<any | null> {
    return await this.get(productId, { 
      namespace: 'price_comparison', 
      version: '1.0' 
    });
  }

  async cacheStoreLocations(
    filters: any, 
    locations: any[], 
    ttl: number = 3600 // 1 hour
  ): Promise<void> {
    const key = this.hashKey(filters);
    await this.set(key, locations, { 
      namespace: 'store_locations', 
      ttl,
      version: '1.0' 
    });
  }

  async getCachedStoreLocations(filters: any): Promise<any[] | null> {
    const key = this.hashKey(filters);
    return await this.get(key, { 
      namespace: 'store_locations', 
      version: '1.0' 
    });
  }

  async cacheExchangeRates(
    rates: any, 
    ttl: number = 3600 // 1 hour
  ): Promise<void> {
    await this.set('current_rates', rates, { 
      namespace: 'exchange_rates', 
      ttl,
      version: '1.0' 
    });
  }

  async getCachedExchangeRates(): Promise<any | null> {
    return await this.get('current_rates', { 
      namespace: 'exchange_rates', 
      version: '1.0' 
    });
  }

  // Cache warming strategies
  
  async warmCache(): Promise<void> {
    console.log('🔥 Starting cache warming...');
    
    // Warm up popular product searches
    const popularSearches = [
      { query: 'iPhone', countries: ['DE', 'AT'] },
      { query: 'Samsung Galaxy', countries: ['DE', 'FR'] },
      { query: 'Shampoo', countries: ['DE', 'AT', 'CH'] },
      { query: 'Coffee', countries: ['DE', 'IT'] },
    ];
    
    // This would typically trigger actual searches to populate cache
    for (const search of popularSearches) {
      const key = this.hashKey(search);
      console.log(`🔥 Warming cache for search: ${search.query}`);
      // In a real implementation, you'd call your search service here
    }
    
    console.log('✅ Cache warming completed');
  }

  async getCacheStats(): Promise<any> {
    try {
      const info = await redisClient.info('memory');
      const keyspace = await redisClient.info('keyspace');
      
      return {
        memory_usage: info,
        keyspace_info: keyspace,
        connection_count: await redisClient.clientList(),
      };
    } catch (error) {
      console.error('Cache stats error:', error);
      return null;
    }
  }

  async flushNamespace(namespace: string): Promise<void> {
    await this.invalidatePattern('*', namespace);
  }

  async flushAll(): Promise<void> {
    try {
      await redisClient.flushAll();
      console.log('🗑️ Cache flushed completely');
    } catch (error) {
      console.error('Cache flush error:', error);
    }
  }
}

// Decorators for automatic caching
export function Cacheable(options: CacheOptions = {}) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    const cache = CacheService.getInstance();

    descriptor.value = async function (...args: any[]) {
      const cacheKey = `${target.constructor.name}.${propertyKey}.${cache['hashKey'](args)}`;
      
      const cached = await cache.get(cacheKey, options);
      if (cached !== null) {
        return cached;
      }

      const result = await originalMethod.apply(this, args);
      await cache.set(cacheKey, result, options);
      
      return result;
    };

    return descriptor;
  };
}

export function CacheEvict(namespace?: string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    const cache = CacheService.getInstance();

    descriptor.value = async function (...args: any[]) {
      const result = await originalMethod.apply(this, args);
      
      if (namespace) {
        await cache.flushNamespace(namespace);
      }
      
      return result;
    };

    return descriptor;
  };
}

export const cacheService = CacheService.getInstance();
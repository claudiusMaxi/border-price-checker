import knex from 'knex';
import { Pool } from 'pg';
import { config } from 'dotenv';

config();

const dbConfig = {
  client: 'pg',
  connection: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'border_price_checker',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    timezone: 'UTC',
  },
  pool: {
    min: parseInt(process.env.DB_POOL_MIN || '5'),
    max: parseInt(process.env.DB_POOL_MAX || '20'),
    createTimeoutMillis: 30000,
    acquireTimeoutMillis: 60000,
    idleTimeoutMillis: 600000,
    reapIntervalMillis: 1000,
    createRetryIntervalMillis: 100,
    propagateCreateError: false,
  },
  acquireConnectionTimeout: 60000,
  asyncStackTraces: process.env.NODE_ENV === 'development',
  debug: process.env.NODE_ENV === 'development',
  migrations: {
    directory: './src/database/migrations',
    tableName: 'knex_migrations',
  },
  seeds: {
    directory: './src/database/seeds',
  },
};

export const db = knex(dbConfig);

export class DatabaseOptimizer {
  private static instance: DatabaseOptimizer;
  private queryCache = new Map<string, { result: any; timestamp: number; ttl: number }>();
  private slowQueryThreshold = 1000;

  public static getInstance(): DatabaseOptimizer {
    if (!DatabaseOptimizer.instance) {
      DatabaseOptimizer.instance = new DatabaseOptimizer();
    }
    return DatabaseOptimizer.instance;
  }

  async executeOptimizedQuery<T = any>(
    queryBuilder: any,
    cacheKey?: string,
    cacheTtl: number = 300000 // 5 minutes
  ): Promise<T> {
    if (cacheKey && this.isCacheValid(cacheKey)) {
      return this.queryCache.get(cacheKey)!.result;
    }

    const startTime = Date.now();
    
    try {
      const result = await queryBuilder;
      const executionTime = Date.now() - startTime;

      if (executionTime > this.slowQueryThreshold) {
        console.warn(`Slow query detected (${executionTime}ms):`, queryBuilder.toString());
      }

      if (cacheKey) {
        this.queryCache.set(cacheKey, {
          result,
          timestamp: Date.now(),
          ttl: cacheTtl,
        });
      }

      return result;
    } catch (error) {
      console.error('Database query error:', error);
      throw error;
    }
  }

  private isCacheValid(cacheKey: string): boolean {
    const cached = this.queryCache.get(cacheKey);
    if (!cached) return false;
    
    return (Date.now() - cached.timestamp) < cached.ttl;
  }

  clearCache(pattern?: string): void {
    if (pattern) {
      const regex = new RegExp(pattern);
      for (const key of this.queryCache.keys()) {
        if (regex.test(key)) {
          this.queryCache.delete(key);
        }
      }
    } else {
      this.queryCache.clear();
    }
  }

  async createIndexes(): Promise<void> {
    const indexes = [
      // Products table indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_name_trgm ON products USING gin(name gin_trgm_ops);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_brand_trgm ON products USING gin(brand gin_trgm_ops);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_description_trgm ON products USING gin(description gin_trgm_ops);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_category_active ON products(category_id, is_active);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_ean_code ON products(ean_code) WHERE ean_code IS NOT NULL;',
      
      // Prices table indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_prices_product_store ON prices(product_id, store_id);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_prices_scraped_at_desc ON prices(scraped_at DESC);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_prices_price_currency ON prices(price, currency);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_prices_on_sale ON prices(is_on_sale) WHERE is_on_sale = true;',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_prices_latest_by_store ON prices(store_id, scraped_at DESC);',
      
      // Stores table indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stores_country_active ON stores(country_code, is_active);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stores_brand_country ON stores(brand, country_code);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stores_location ON stores USING gist(point(longitude, latitude));',
      
      // Store chains indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_store_chains_operating_countries ON store_chains USING gin(operating_countries);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_store_chains_categories ON store_chains USING gin(category_specialization);',
      
      // Users and alerts indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_price_alerts_user_active ON price_alerts(user_id, is_active);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_price_alerts_product ON price_alerts(product_id) WHERE is_active = true;',
      
      // Affiliate indexes
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_affiliate_clicks_tracking ON affiliate_clicks(tracking_id);',
      'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_affiliate_clicks_date ON affiliate_clicks(clicked_at DESC);',
      
      // Enable trigram extension for fuzzy search
      'CREATE EXTENSION IF NOT EXISTS pg_trgm;',
      'CREATE EXTENSION IF NOT EXISTS btree_gin;',
    ];

    for (const indexQuery of indexes) {
      try {
        await db.raw(indexQuery);
        console.log('✅ Index created:', indexQuery.split(' ')[5] || 'extension');
      } catch (error) {
        if (!error.message?.includes('already exists')) {
          console.error('❌ Failed to create index:', error.message);
        }
      }
    }
  }

  async analyzeTableStats(): Promise<void> {
    const tables = ['products', 'prices', 'stores', 'store_chains', 'users', 'categories'];
    
    for (const table of tables) {
      try {
        await db.raw(`ANALYZE ${table};`);
        console.log(`✅ Analyzed table: ${table}`);
      } catch (error) {
        console.error(`❌ Failed to analyze table ${table}:`, error.message);
      }
    }
  }

  async optimizeQueries(): Promise<void> {
    const optimizations = [
      // Update table statistics
      'VACUUM ANALYZE;',
      
      // Set optimal work memory for queries
      'SET work_mem = "256MB";',
      
      // Enable parallel queries
      'SET max_parallel_workers_per_gather = 4;',
      
      // Optimize random page cost for SSD
      'SET random_page_cost = 1.1;',
      
      // Enable JIT compilation for complex queries
      'SET jit = on;',
    ];

    for (const optimization of optimizations) {
      try {
        await db.raw(optimization);
        console.log('✅ Applied optimization:', optimization.split(' ')[1]);
      } catch (error) {
        console.error('❌ Failed optimization:', error.message);
      }
    }
  }

  async getConnectionPoolStats(): Promise<any> {
    const pool = (db as any).client.pool;
    return {
      size: pool.size,
      available: pool.available,
      borrowed: pool.borrowed,
      invalid: pool.invalid,
      pending: pool.pending,
    };
  }

  async monitorSlowQueries(): Promise<void> {
    setInterval(async () => {
      try {
        const slowQueries = await db.raw(`
          SELECT 
            query,
            calls,
            total_exec_time,
            mean_exec_time,
            rows
          FROM pg_stat_statements 
          WHERE mean_exec_time > 1000 
          ORDER BY mean_exec_time DESC 
          LIMIT 10;
        `);
        
        if (slowQueries.rows.length > 0) {
          console.warn('🐌 Slow queries detected:', slowQueries.rows);
        }
      } catch (error) {
        // pg_stat_statements extension might not be enabled
      }
    }, 300000); // Check every 5 minutes
  }
}

export const dbOptimizer = DatabaseOptimizer.getInstance();

export const createOptimizedQuery = (baseQuery: any) => {
  return {
    cached: (cacheKey: string, ttl?: number) => 
      dbOptimizer.executeOptimizedQuery(baseQuery, cacheKey, ttl),
    
    withHint: (hint: string) => 
      baseQuery.raw(`/*+ ${hint} */`),
    
    explain: () => 
      db.raw(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${baseQuery.toString()}`),
    
    profile: async () => {
      const start = Date.now();
      const result = await baseQuery;
      const duration = Date.now() - start;
      console.log(`Query executed in ${duration}ms:`, baseQuery.toString());
      return result;
    },
  };
};

export default db;
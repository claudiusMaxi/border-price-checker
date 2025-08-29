import { AmazonScraper } from './scrapers/AmazonScraper';
import { DMScraper } from './scrapers/DMScraper';
import { BaseScraper, ScrapedProduct } from './scrapers/BaseScraper';
import { db } from '@/config/database';
import { redisClient } from '@/config/redis';

interface ScrapingConfig {
  store_id: string;
  scraper_type: string;
  country_code: string;
  enabled: boolean;
  urls: string[];
}

export class ScrapingService {
  private scrapers: Map<string, BaseScraper> = new Map();

  constructor() {
    this.initScrapers();
  }

  private initScrapers(): void {
    const countries = ['DE', 'AT', 'CH', 'FR'];
    
    countries.forEach(country => {
      this.scrapers.set(`amazon_${country}`, new AmazonScraper(country));
      
      if (['DE', 'AT', 'CH'].includes(country)) {
        this.scrapers.set(`dm_${country}`, new DMScraper(country));
      }
    });
  }

  async scrapeStore(storeId: string): Promise<ScrapedProduct[]> {
    try {
      const store = await db('stores').where({ id: storeId }).first();
      if (!store || !store.is_active) {
        throw new Error(`Store ${storeId} not found or inactive`);
      }

      const config = store.scraping_config as ScrapingConfig;
      if (!config.enabled || !config.urls || config.urls.length === 0) {
        console.log(`Scraping disabled or no URLs configured for store ${storeId}`);
        return [];
      }

      const scraperKey = `${config.scraper_type}_${config.country_code}`;
      const scraper = this.scrapers.get(scraperKey);
      
      if (!scraper) {
        throw new Error(`Scraper not found for ${scraperKey}`);
      }

      console.log(`Starting scraping for ${store.name} (${config.urls.length} URLs)`);
      const products = await scraper.scrapeMultipleProducts(config.urls);
      
      console.log(`Scraped ${products.length} products from ${store.name}`);
      return products;
    } catch (error) {
      console.error(`Scraping error for store ${storeId}:`, error);
      throw error;
    }
  }

  async scrapeAndSaveProducts(storeId: string): Promise<void> {
    try {
      const scrapedProducts = await this.scrapeStore(storeId);
      
      for (const scrapedProduct of scrapedProducts) {
        await this.saveScrapedProduct(storeId, scrapedProduct);
      }

      const cacheKey = `store_last_scraped:${storeId}`;
      await redisClient.setEx(cacheKey, 3600, new Date().toISOString());
      
      console.log(`Successfully saved ${scrapedProducts.length} products for store ${storeId}`);
    } catch (error) {
      console.error(`Save scraping error for store ${storeId}:`, error);
      throw error;
    }
  }

  private async saveScrapedProduct(storeId: string, scrapedProduct: ScrapedProduct): Promise<void> {
    const trx = await db.transaction();
    
    try {
      let product = await trx('products')
        .where({ name: scrapedProduct.name })
        .andWhere({ brand: scrapedProduct.brand || null })
        .first();

      if (!product) {
        [product] = await trx('products').insert({
          name: scrapedProduct.name,
          brand: scrapedProduct.brand,
          description: scrapedProduct.description,
          images: scrapedProduct.imageUrl ? [scrapedProduct.imageUrl] : [],
          ean_code: scrapedProduct.ean,
          is_active: true,
        }).returning('*');
      }

      await trx('prices').insert({
        product_id: product.id,
        store_id: storeId,
        price: scrapedProduct.price,
        currency: scrapedProduct.currency,
        original_price: scrapedProduct.originalPrice,
        is_on_sale: Boolean(scrapedProduct.originalPrice && scrapedProduct.originalPrice > scrapedProduct.price),
        product_url: scrapedProduct.productUrl,
        in_stock: scrapedProduct.inStock,
        scraped_at: new Date(),
      });

      await trx.commit();
    } catch (error) {
      await trx.rollback();
      throw error;
    }
  }

  async searchProducts(query: string, countryCodes: string[] = ['DE']): Promise<ScrapedProduct[]> {
    const results: ScrapedProduct[] = [];

    for (const countryCode of countryCodes) {
      const amazonScraper = this.scrapers.get(`amazon_${countryCode}`);
      const dmScraper = this.scrapers.get(`dm_${countryCode}`);

      try {
        if (amazonScraper) {
          const amazonProducts = await amazonScraper.searchProducts(query);
          results.push(...amazonProducts);
        }

        if (dmScraper && ['DE', 'AT', 'CH'].includes(countryCode)) {
          const dmProducts = await dmScraper.searchProducts(query);
          results.push(...dmProducts);
        }
      } catch (error) {
        console.error(`Search error for ${countryCode}:`, error);
      }
    }

    return results;
  }

  async scheduleStoreScraping(storeId: string): Promise<void> {
    const cacheKey = `store_last_scraped:${storeId}`;
    const lastScraped = await redisClient.get(cacheKey);
    
    if (lastScraped) {
      const lastScrapedTime = new Date(lastScraped);
      const timeDiff = Date.now() - lastScrapedTime.getTime();
      const hoursSinceLastScrape = timeDiff / (1000 * 60 * 60);
      
      if (hoursSinceLastScrape < 6) {
        console.log(`Store ${storeId} was scraped ${hoursSinceLastScrape.toFixed(1)} hours ago, skipping`);
        return;
      }
    }

    setTimeout(async () => {
      try {
        await this.scrapeAndSaveProducts(storeId);
      } catch (error) {
        console.error(`Scheduled scraping failed for store ${storeId}:`, error);
      }
    }, Math.random() * 30000);
  }
}
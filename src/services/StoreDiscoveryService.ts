import puppeteer, { Browser, Page } from 'puppeteer';
import { StoreManagementService } from './StoreManagementService';
import { db } from '@/config/database';

export interface DiscoveredStore {
  name: string;
  website_url: string;
  country_code: string;
  estimated_type: 'physical' | 'online' | 'hybrid';
  categories: string[];
  contact_info?: {
    email?: string;
    phone?: string;
    address?: string;
  };
  social_media?: {
    facebook?: string;
    instagram?: string;
    twitter?: string;
  };
  confidence_score: number;
}

interface StoreDiscoverySource {
  name: string;
  base_url: string;
  search_patterns: string[];
  selectors: {
    store_links: string;
    store_names: string;
    store_info?: string;
  };
}

export class StoreDiscoveryService {
  private browser: Browser | null = null;
  private storeManagement: StoreManagementService;

  private discoverySources: StoreDiscoverySource[] = [
    {
      name: 'Google Business Directory',
      base_url: 'https://www.google.com/maps/search',
      search_patterns: [
        'electronics stores {country}',
        'supermarkets {country}',
        'pharmacies {country}',
        'fashion stores {country}',
        'home improvement {country}',
      ],
      selectors: {
        store_links: '[data-result-index] a',
        store_names: '[data-result-index] .fontHeadlineSmall',
        store_info: '[data-result-index] .fontBodyMedium',
      },
    },
    {
      name: 'Yellow Pages Europe',
      base_url: 'https://www.europages.com',
      search_patterns: [
        '/search/{category}',
      ],
      selectors: {
        store_links: '.company-item a',
        store_names: '.company-name',
      },
    },
    {
      name: 'Shopping Portal Discovery',
      base_url: 'https://www.idealo.com',
      search_patterns: [
        '/preisvergleich/ShopList.html',
      ],
      selectors: {
        store_links: '.shop-list-item a',
        store_names: '.shop-name',
      },
    },
  ];

  constructor() {
    this.storeManagement = new StoreManagementService();
  }

  async initBrowser(): Promise<void> {
    this.browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
        '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      ],
    });
  }

  async closeBrowser(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  async discoverStoresInCountry(
    countryCode: string,
    categories: string[] = ['electronics', 'supermarket', 'pharmacy', 'fashion'],
    maxStoresPerCategory: number = 50
  ): Promise<DiscoveredStore[]> {
    if (!this.browser) {
      await this.initBrowser();
    }

    const discoveredStores: DiscoveredStore[] = [];

    for (const category of categories) {
      console.log(`Discovering ${category} stores in ${countryCode}`);
      
      try {
        const categoryStores = await this.discoverStoresInCategory(
          countryCode, 
          category, 
          maxStoresPerCategory
        );
        discoveredStores.push(...categoryStores);
        
        await this.delay(3000);
      } catch (error) {
        console.error(`Failed to discover ${category} stores:`, error);
      }
    }

    const uniqueStores = this.deduplicateStores(discoveredStores);
    console.log(`Discovered ${uniqueStores.length} unique stores in ${countryCode}`);

    return uniqueStores;
  }

  private async discoverStoresInCategory(
    countryCode: string,
    category: string,
    maxStores: number
  ): Promise<DiscoveredStore[]> {
    const stores: DiscoveredStore[] = [];
    
    for (const source of this.discoverySources) {
      try {
        const sourceStores = await this.searchStoresInSource(
          source,
          countryCode,
          category,
          Math.ceil(maxStores / this.discoverySources.length)
        );
        stores.push(...sourceStores);
      } catch (error) {
        console.error(`Error searching ${source.name}:`, error);
      }
      
      await this.delay(2000);
    }

    return stores.slice(0, maxStores);
  }

  private async searchStoresInSource(
    source: StoreDiscoverySource,
    countryCode: string,
    category: string,
    maxResults: number
  ): Promise<DiscoveredStore[]> {
    if (!this.browser) return [];

    const page = await this.browser.newPage();
    const stores: DiscoveredStore[] = [];

    try {
      for (const pattern of source.search_patterns) {
        const searchUrl = this.buildSearchUrl(source.base_url, pattern, countryCode, category);
        
        await page.goto(searchUrl, { 
          waitUntil: 'domcontentloaded',
          timeout: 30000 
        });

        await this.delay(2000);

        const pageStores = await this.extractStoresFromPage(page, source, countryCode, category);
        stores.push(...pageStores);

        if (stores.length >= maxResults) break;
      }
    } finally {
      await page.close();
    }

    return stores.slice(0, maxResults);
  }

  private buildSearchUrl(baseUrl: string, pattern: string, countryCode: string, category: string): string {
    const countryName = this.getCountryName(countryCode);
    return pattern
      .replace('{country}', countryName)
      .replace('{category}', category)
      .replace('{base_url}', baseUrl);
  }

  private async extractStoresFromPage(
    page: Page,
    source: StoreDiscoverySource,
    countryCode: string,
    category: string
  ): Promise<DiscoveredStore[]> {
    return await page.evaluate((selectors, countryCode, category) => {
      const stores: any[] = [];
      
      const storeElements = document.querySelectorAll(selectors.store_links);
      const nameElements = document.querySelectorAll(selectors.store_names);
      
      for (let i = 0; i < Math.min(storeElements.length, nameElements.length, 20); i++) {
        const linkElement = storeElements[i] as HTMLAnchorElement;
        const nameElement = nameElements[i];
        
        const name = nameElement?.textContent?.trim();
        const href = linkElement?.href;
        
        if (name && href && name.length > 2) {
          stores.push({
            name,
            website_url: href,
            country_code: countryCode,
            estimated_type: 'hybrid' as const,
            categories: [category],
            confidence_score: 0.7,
          });
        }
      }
      
      return stores;
    }, source.selectors, countryCode, category);
  }

  async validateDiscoveredStore(store: DiscoveredStore): Promise<DiscoveredStore | null> {
    if (!this.browser) return null;

    const page = await this.browser.newPage();
    
    try {
      await page.goto(store.website_url, { 
        waitUntil: 'domcontentloaded',
        timeout: 20000 
      });

      const validation = await page.evaluate(() => {
        const title = document.title || '';
        const metaDescription = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
        const hasEcommerce = !!(
          document.querySelector('[data-test*="cart"]') ||
          document.querySelector('[class*="cart"]') ||
          document.querySelector('[id*="cart"]') ||
          document.querySelector('button[class*="add"]') ||
          document.querySelector('.shop') ||
          document.querySelector('.store')
        );

        const hasStoreLocator = !!(
          document.querySelector('[href*="store"]') ||
          document.querySelector('[href*="location"]') ||
          document.querySelector('[class*="locator"]')
        );

        const contactInfo = {
          email: document.querySelector('[href^="mailto:"]')?.getAttribute('href')?.replace('mailto:', ''),
          phone: document.querySelector('[href^="tel:"]')?.getAttribute('href')?.replace('tel:', ''),
        };

        return {
          title,
          meta_description: metaDescription,
          has_ecommerce: hasEcommerce,
          has_store_locator: hasStoreLocator,
          contact_info: contactInfo,
          is_valid_store: title.length > 0 && (hasEcommerce || hasStoreLocator),
        };
      });

      if (!validation.is_valid_store) {
        return null;
      }

      const enhancedStore: DiscoveredStore = {
        ...store,
        estimated_type: validation.has_ecommerce && validation.has_store_locator ? 'hybrid' :
                       validation.has_ecommerce ? 'online' : 'physical',
        contact_info: validation.contact_info,
        confidence_score: this.calculateConfidenceScore(validation),
      };

      await this.delay(1000);
      return enhancedStore;

    } catch (error) {
      console.error(`Validation failed for ${store.website_url}:`, error);
      return null;
    } finally {
      await page.close();
    }
  }

  private calculateConfidenceScore(validation: any): number {
    let score = 0.5;
    
    if (validation.title.length > 10) score += 0.2;
    if (validation.meta_description.length > 20) score += 0.1;
    if (validation.has_ecommerce) score += 0.2;
    if (validation.has_store_locator) score += 0.1;
    if (validation.contact_info.email) score += 0.1;
    if (validation.contact_info.phone) score += 0.1;
    
    return Math.min(score, 1.0);
  }

  async saveDiscoveredStore(store: DiscoveredStore): Promise<string | null> {
    try {
      const existingChain = await db('store_chains')
        .where('name', 'ilike', `%${store.name}%`)
        .orWhere('website_url', store.website_url)
        .first();

      if (existingChain) {
        console.log(`Store ${store.name} already exists as chain ${existingChain.id}`);
        return existingChain.id;
      }

      const chainId = await this.storeManagement.addStoreChain({
        name: store.name,
        brand_code: this.generateBrandCode(store.name),
        description: `Auto-discovered ${store.categories.join(', ')} store`,
        headquarters_country: store.country_code,
        operating_countries: [store.country_code],
        store_type: store.estimated_type,
        category_specialization: store.categories,
        website_url: store.website_url,
        price_level: '3',
        has_api: false,
        api_config: {},
        is_active: store.confidence_score > 0.6,
      });

      if (store.estimated_type !== 'online') {
        await this.storeManagement.addStoreLocation({
          chain_id: chainId,
          name: store.name,
          country_code: store.country_code,
          city: 'Unknown',
          address: store.contact_info?.address,
          opening_hours: {},
          services: [],
          price_level: '3',
          online_ordering: store.estimated_type === 'hybrid',
          pickup_available: false,
          delivery_available: false,
          phone: store.contact_info?.phone,
          email: store.contact_info?.email,
          is_active: true,
        });
      }

      console.log(`Saved discovered store: ${store.name} (Chain ID: ${chainId})`);
      return chainId;

    } catch (error) {
      console.error(`Failed to save store ${store.name}:`, error);
      return null;
    }
  }

  private generateBrandCode(storeName: string): string {
    return storeName
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .substring(0, 10);
  }

  private deduplicateStores(stores: DiscoveredStore[]): DiscoveredStore[] {
    const seen = new Set<string>();
    const unique: DiscoveredStore[] = [];

    for (const store of stores) {
      const key = `${store.name.toLowerCase()}-${store.website_url}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(store);
      }
    }

    return unique.sort((a, b) => b.confidence_score - a.confidence_score);
  }

  private getCountryName(countryCode: string): string {
    const countryNames: { [key: string]: string } = {
      DE: 'Germany',
      AT: 'Austria',
      CH: 'Switzerland',
      FR: 'France',
      IT: 'Italy',
      ES: 'Spain',
      NL: 'Netherlands',
      BE: 'Belgium',
      PL: 'Poland',
      CZ: 'Czech Republic',
      HU: 'Hungary',
      SK: 'Slovakia',
      SI: 'Slovenia',
      RO: 'Romania',
      BG: 'Bulgaria',
      HR: 'Croatia',
      EE: 'Estonia',
      LV: 'Latvia',
      LT: 'Lithuania',
      SE: 'Sweden',
      DK: 'Denmark',
      FI: 'Finland',
      NO: 'Norway',
      IE: 'Ireland',
      IS: 'Iceland',
      MT: 'Malta',
      CY: 'Cyprus',
      GB: 'United Kingdom',
      LU: 'Luxembourg',
      LI: 'Liechtenstein',
    };
    
    return countryNames[countryCode] || countryCode;
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async runDiscoveryForAllCountries(
    categories: string[] = ['electronics', 'supermarket', 'pharmacy', 'fashion'],
    maxStoresPerCountryCategory: number = 20
  ): Promise<void> {
    const europeanCountries = await db('european_countries')
      .where('is_active', true)
      .select('code');

    for (const country of europeanCountries) {
      console.log(`Starting store discovery for ${country.code}`);
      
      try {
        const discoveredStores = await this.discoverStoresInCountry(
          country.code,
          categories,
          maxStoresPerCountryCategory
        );

        let savedCount = 0;
        for (const store of discoveredStores) {
          const validatedStore = await this.validateDiscoveredStore(store);
          if (validatedStore && validatedStore.confidence_score > 0.6) {
            const chainId = await this.saveDiscoveredStore(validatedStore);
            if (chainId) savedCount++;
          }
          
          await this.delay(1000);
        }

        console.log(`Completed ${country.code}: Found ${discoveredStores.length}, Saved ${savedCount} stores`);
        
        await this.delay(5000);
      } catch (error) {
        console.error(`Failed discovery for ${country.code}:`, error);
      }
    }
  }
}
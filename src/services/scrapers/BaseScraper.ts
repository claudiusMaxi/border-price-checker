import puppeteer, { Browser, Page } from 'puppeteer';

export interface ScrapedProduct {
  name: string;
  price: number;
  originalPrice?: number;
  currency: string;
  inStock: boolean;
  productUrl: string;
  imageUrl?: string;
  brand?: string;
  description?: string;
  ean?: string;
}

export abstract class BaseScraper {
  protected browser: Browser | null = null;
  protected page: Page | null = null;
  
  abstract storeName: string;
  abstract baseUrl: string;
  abstract countryCode: string;

  protected async initBrowser(): Promise<void> {
    this.browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
        '--disable-features=VizDisplayCompositor',
      ],
    });

    this.page = await this.browser.newPage();
    
    await this.page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    await this.page.setViewport({ width: 1920, height: 1080 });
    
    await this.page.setExtraHTTPHeaders({
      'Accept-Language': 'en-US,en;q=0.9',
    });
  }

  protected async closeBrowser(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
    }
  }

  protected async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  protected extractPrice(priceText: string): number {
    const cleanPrice = priceText
      .replace(/[^\d,.-]/g, '')
      .replace(',', '.');
    
    return parseFloat(cleanPrice) || 0;
  }

  protected extractCurrency(priceText: string): string {
    const currencySymbols = {
      '€': 'EUR',
      '$': 'USD',
      '£': 'GBP',
      'CHF': 'CHF',
      'Fr.': 'CHF',
    };

    for (const [symbol, code] of Object.entries(currencySymbols)) {
      if (priceText.includes(symbol)) {
        return code;
      }
    }

    return this.getDefaultCurrency();
  }

  protected getDefaultCurrency(): string {
    const currencyMap: { [key: string]: string } = {
      DE: 'EUR',
      AT: 'EUR',
      CH: 'CHF',
      FR: 'EUR',
      IT: 'EUR',
      ES: 'EUR',
      NL: 'EUR',
      BE: 'EUR',
    };
    
    return currencyMap[this.countryCode] || 'EUR';
  }

  abstract scrapeProduct(productUrl: string): Promise<ScrapedProduct | null>;
  abstract searchProducts(query: string): Promise<ScrapedProduct[]>;
  
  public async scrapeMultipleProducts(urls: string[]): Promise<ScrapedProduct[]> {
    const results: ScrapedProduct[] = [];
    
    try {
      await this.initBrowser();
      
      for (const url of urls) {
        try {
          const product = await this.scrapeProduct(url);
          if (product) {
            results.push(product);
          }
          
          await this.delay(2000 + Math.random() * 2000);
        } catch (error) {
          console.error(`Failed to scrape ${url}:`, error);
        }
      }
    } finally {
      await this.closeBrowser();
    }
    
    return results;
  }
}
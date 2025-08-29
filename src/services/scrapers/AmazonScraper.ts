import { BaseScraper, ScrapedProduct } from './BaseScraper';

export class AmazonScraper extends BaseScraper {
  storeName = 'Amazon';
  baseUrl: string;
  countryCode: string;

  private domains = {
    DE: 'amazon.de',
    AT: 'amazon.de',
    FR: 'amazon.fr',
    IT: 'amazon.it',
    ES: 'amazon.es',
    NL: 'amazon.nl',
    BE: 'amazon.be',
    CH: 'amazon.de',
  };

  constructor(countryCode: string) {
    super();
    this.countryCode = countryCode;
    this.baseUrl = `https://${this.domains[countryCode as keyof typeof this.domains] || 'amazon.com'}`;
  }

  async scrapeProduct(productUrl: string): Promise<ScrapedProduct | null> {
    if (!this.page) throw new Error('Browser not initialized');

    try {
      await this.page.goto(productUrl, { 
        waitUntil: 'domcontentloaded',
        timeout: 30000 
      });

      await this.page.waitForSelector('#productTitle', { timeout: 10000 });

      const product = await this.page.evaluate(() => {
        const nameElement = document.querySelector('#productTitle');
        const priceElement = document.querySelector('.a-price-whole') || 
                             document.querySelector('.a-offscreen') ||
                             document.querySelector('.a-price');
        const imageElement = document.querySelector('#landingImage') as HTMLImageElement;
        const brandElement = document.querySelector('#bylineInfo_feature_div .a-link-normal');

        const name = nameElement?.textContent?.trim() || '';
        const priceText = priceElement?.textContent?.trim() || '0';
        const imageUrl = imageElement?.src || '';
        const brand = brandElement?.textContent?.trim() || '';

        const inStock = !document.querySelector('.a-color-error, .a-color-state');

        return {
          name,
          priceText,
          imageUrl,
          brand,
          inStock: Boolean(inStock),
        };
      });

      if (!product.name) return null;

      return {
        name: product.name,
        price: this.extractPrice(product.priceText),
        currency: this.extractCurrency(product.priceText),
        inStock: product.inStock,
        productUrl,
        imageUrl: product.imageUrl,
        brand: product.brand,
      };
    } catch (error) {
      console.error(`Amazon scraping error for ${productUrl}:`, error);
      return null;
    }
  }

  async searchProducts(query: string): Promise<ScrapedProduct[]> {
    if (!this.page) throw new Error('Browser not initialized');

    try {
      const searchUrl = `${this.baseUrl}/s?k=${encodeURIComponent(query)}`;
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded' });

      await this.page.waitForSelector('[data-component-type="s-search-result"]', { timeout: 10000 });

      const products = await this.page.evaluate(() => {
        const results = document.querySelectorAll('[data-component-type="s-search-result"]');
        const products: any[] = [];

        results.forEach((result, index) => {
          if (index >= 10) return;

          const titleElement = result.querySelector('h2 a span');
          const priceElement = result.querySelector('.a-price-whole') || 
                              result.querySelector('.a-offscreen');
          const imageElement = result.querySelector('img');
          const linkElement = result.querySelector('h2 a');

          const name = titleElement?.textContent?.trim();
          const priceText = priceElement?.textContent?.trim() || '0';
          const imageUrl = imageElement?.getAttribute('src');
          const relativeUrl = linkElement?.getAttribute('href');

          if (name && relativeUrl) {
            products.push({
              name,
              priceText,
              imageUrl,
              relativeUrl,
            });
          }
        });

        return products;
      });

      return products.map(product => ({
        name: product.name,
        price: this.extractPrice(product.priceText),
        currency: this.getDefaultCurrency(),
        inStock: true,
        productUrl: `${this.baseUrl}${product.relativeUrl}`,
        imageUrl: product.imageUrl,
      }));
    } catch (error) {
      console.error('Amazon search error:', error);
      return [];
    }
  }
}
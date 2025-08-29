import { BaseScraper, ScrapedProduct } from './BaseScraper';

export class DMScraper extends BaseScraper {
  storeName = 'DM';
  baseUrl: string;
  countryCode: string;

  private domains = {
    DE: 'dm.de',
    AT: 'dm-drogeriemarkt.at',
    CH: 'dm.ch',
  };

  constructor(countryCode: string) {
    super();
    this.countryCode = countryCode;
    this.baseUrl = `https://www.${this.domains[countryCode as keyof typeof this.domains] || 'dm.de'}`;
  }

  async scrapeProduct(productUrl: string): Promise<ScrapedProduct | null> {
    if (!this.page) throw new Error('Browser not initialized');

    try {
      await this.page.goto(productUrl, { 
        waitUntil: 'domcontentloaded',
        timeout: 30000 
      });

      await this.page.waitForSelector('.product-title', { timeout: 10000 });

      const product = await this.page.evaluate(() => {
        const nameElement = document.querySelector('.product-title h1');
        const priceElement = document.querySelector('.price-current .price-value');
        const originalPriceElement = document.querySelector('.price-previous .price-value');
        const imageElement = document.querySelector('.product-image img') as HTMLImageElement;
        const brandElement = document.querySelector('.product-brand');
        const availabilityElement = document.querySelector('.availability-status');

        const name = nameElement?.textContent?.trim() || '';
        const priceText = priceElement?.textContent?.trim() || '0';
        const originalPriceText = originalPriceElement?.textContent?.trim();
        const imageUrl = imageElement?.src || '';
        const brand = brandElement?.textContent?.trim() || '';
        const availabilityText = availabilityElement?.textContent?.trim() || '';

        const inStock = !availabilityText.includes('nicht verfügbar') && 
                       !availabilityText.includes('ausverkauft');

        return {
          name,
          priceText,
          originalPriceText,
          imageUrl,
          brand,
          inStock,
        };
      });

      if (!product.name) return null;

      const scrapedProduct: ScrapedProduct = {
        name: product.name,
        price: this.extractPrice(product.priceText),
        currency: this.extractCurrency(product.priceText),
        inStock: product.inStock,
        productUrl,
        imageUrl: product.imageUrl,
        brand: product.brand,
      };

      if (product.originalPriceText) {
        scrapedProduct.originalPrice = this.extractPrice(product.originalPriceText);
      }

      return scrapedProduct;
    } catch (error) {
      console.error(`DM scraping error for ${productUrl}:`, error);
      return null;
    }
  }

  async searchProducts(query: string): Promise<ScrapedProduct[]> {
    if (!this.page) throw new Error('Browser not initialized');

    try {
      const searchUrl = `${this.baseUrl}/search?query=${encodeURIComponent(query)}`;
      await this.page.goto(searchUrl, { waitUntil: 'domcontentloaded' });

      await this.page.waitForSelector('.product-tile', { timeout: 10000 });

      const products = await this.page.evaluate(() => {
        const results = document.querySelectorAll('.product-tile');
        const products: any[] = [];

        results.forEach((result, index) => {
          if (index >= 10) return;

          const titleElement = result.querySelector('.product-title');
          const priceElement = result.querySelector('.price-current .price-value');
          const imageElement = result.querySelector('.product-image img');
          const linkElement = result.querySelector('a');
          const brandElement = result.querySelector('.product-brand');

          const name = titleElement?.textContent?.trim();
          const priceText = priceElement?.textContent?.trim() || '0';
          const imageUrl = imageElement?.getAttribute('src');
          const relativeUrl = linkElement?.getAttribute('href');
          const brand = brandElement?.textContent?.trim();

          if (name && relativeUrl) {
            products.push({
              name,
              priceText,
              imageUrl,
              relativeUrl,
              brand,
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
        productUrl: product.relativeUrl.startsWith('http') 
          ? product.relativeUrl 
          : `${this.baseUrl}${product.relativeUrl}`,
        imageUrl: product.imageUrl,
        brand: product.brand,
      }));
    } catch (error) {
      console.error('DM search error:', error);
      return [];
    }
  }
}
import { Cluster } from 'puppeteer-cluster';
import { ProxyService, ProxyConfig } from './ProxyService';
import { CaptchaSolver } from './CaptchaSolver';
import { ScrapedProduct } from './scrapers/BaseScraper';
import { AmazonScraper } from './scrapers/AmazonScraper';
import { DMScraper } from './scrapers/DMScraper';

export interface EnhancedScrapingJob {
  id: string;
  store_id: string;
  urls: string[];
  priority: 'high' | 'medium' | 'low';
  retry_count: number;
  max_retries: number;
  proxy_required: boolean;
  captcha_solving: boolean;
  created_at: Date;
  scheduled_for?: Date;
}

export interface ScrapingResult {
  job_id: string;
  url: string;
  success: boolean;
  product?: ScrapedProduct;
  error?: string;
  response_time: number;
  proxy_used?: string;
  captcha_encountered: boolean;
  captcha_solved: boolean;
}

export class EnhancedScrapingService {
  private cluster: Cluster<EnhancedScrapingJob> | null = null;
  private proxyService: ProxyService;
  private captchaSolver: CaptchaSolver;
  private jobQueue: Map<string, EnhancedScrapingJob> = new Map();
  private results: Map<string, ScrapingResult[]> = new Map();
  private concurrency = parseInt(process.env.SCRAPING_CONCURRENCY || '3');

  constructor() {
    this.proxyService = new ProxyService();
    this.captchaSolver = new CaptchaSolver();
    this.initializeCluster();
  }

  private async initializeCluster(): Promise<void> {
    try {
      this.cluster = await Cluster.launch({
        concurrency: Cluster.CONCURRENCY_CONTEXT,
        maxConcurrency: this.concurrency,
        puppeteerOptions: {
          headless: true,
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--disable-gpu',
            '--disable-background-timer-throttling',
            '--disable-backgrounding-occluded-windows',
            '--disable-renderer-backgrounding',
            '--disable-features=TranslateUI',
            '--disable-ipc-flooding-protection',
          ],
          defaultViewport: {
            width: 1920,
            height: 1080,
          },
        },
        timeout: 120000, // 2 minutes per task
        retryLimit: 0, // We handle retries manually
        monitor: process.env.NODE_ENV === 'development',
      });

      await this.cluster.task(async ({ page, data: job }) => {
        return await this.processScrapingJob(page, job);
      });

      console.log(`🕷️ Enhanced scraping cluster initialized with ${this.concurrency} workers`);
    } catch (error) {
      console.error('❌ Failed to initialize scraping cluster:', error);
      throw error;
    }
  }

  private async processScrapingJob(page: any, job: EnhancedScrapingJob): Promise<ScrapingResult[]> {
    const results: ScrapingResult[] = [];
    let currentProxy: ProxyConfig | null = null;

    try {
      // Set up proxy if required
      if (job.proxy_required) {
        currentProxy = this.proxyService.getBestProxy({
          min_success_rate: 70,
          max_response_time: 10000,
        });

        if (currentProxy) {
          const proxyUrl = this.proxyService.generateProxyUrl(currentProxy);
          await page.setRequestInterception(true);
          
          page.on('request', (request: any) => {
            request.continue({
              // @ts-ignore
              proxy: proxyUrl,
            });
          });

          console.log(`🔄 Using proxy: ${currentProxy.host}:${currentProxy.port}`);
        } else {
          console.warn('⚠️ No suitable proxy available, proceeding without proxy');
        }
      }

      // Set random user agent
      const userAgent = await this.proxyService.rotateUserAgent();
      await page.setUserAgent(userAgent);

      // Set additional headers
      await page.setExtraHTTPHeaders({
        'Accept-Language': 'en-US,en;q=0.9,de;q=0.8',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'DNT': '1',
        'Connection': 'keep-alive',
      });

      // Process each URL in the job
      for (const url of job.urls) {
        const startTime = Date.now();
        let captchaEncountered = false;
        let captchaSolved = false;

        try {
          // Navigate to the page
          await page.goto(url, {
            waitUntil: 'domcontentloaded',
            timeout: 30000,
          });

          // Check for and handle Cloudflare
          await this.captchaSolver.bypassCloudflare(page);

          // Check for CAPTCHAs
          captchaEncountered = await this.captchaSolver.detectCaptcha(page) !== null;
          
          if (captchaEncountered && job.captcha_solving) {
            console.log('🧩 CAPTCHA detected, attempting to solve...');
            captchaSolved = await this.captchaSolver.solveCaptchaOnPage(page);
            
            if (!captchaSolved) {
              throw new Error('CAPTCHA solving failed');
            }
          } else if (captchaEncountered) {
            throw new Error('CAPTCHA encountered but solving disabled');
          }

          // Wait for content to load
          await page.waitForTimeout(2000 + Math.random() * 3000);

          // Scrape the product data
          const product = await this.scrapeProductFromPage(page, url);
          const responseTime = Date.now() - startTime;

          if (product) {
            results.push({
              job_id: job.id,
              url,
              success: true,
              product,
              response_time: responseTime,
              proxy_used: currentProxy ? `${currentProxy.host}:${currentProxy.port}` : undefined,
              captcha_encountered: captchaEncountered,
              captcha_solved: captchaSolved,
            });

            // Record successful proxy usage
            if (currentProxy) {
              await this.proxyService.recordProxyResult(
                `${currentProxy.host}:${currentProxy.port}`,
                true,
                responseTime
              );
            }

            console.log(`✅ Successfully scraped: ${product.name}`);
          } else {
            throw new Error('No product data extracted');
          }

        } catch (error) {
          const responseTime = Date.now() - startTime;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          
          results.push({
            job_id: job.id,
            url,
            success: false,
            error: errorMessage,
            response_time: responseTime,
            proxy_used: currentProxy ? `${currentProxy.host}:${currentProxy.port}` : undefined,
            captcha_encountered: captchaEncountered,
            captcha_solved: captchaSolved,
          });

          // Record proxy failure
          if (currentProxy) {
            const errorType = errorMessage.includes('CAPTCHA') ? 'captcha' :
                            errorMessage.includes('blocked') ? 'blocked' :
                            errorMessage.includes('timeout') ? 'timeout' : 'connection';
            
            await this.proxyService.recordProxyResult(
              `${currentProxy.host}:${currentProxy.port}`,
              false,
              responseTime,
              errorType
            );
          }

          console.error(`❌ Failed to scrape ${url}: ${errorMessage}`);
        }

        // Add delay between requests
        await page.waitForTimeout(3000 + Math.random() * 2000);
      }

      return results;
    } catch (error) {
      console.error('❌ Job processing error:', error);
      return results;
    }
  }

  private async scrapeProductFromPage(page: any, url: string): Promise<ScrapedProduct | null> {
    // Determine scraper based on URL
    if (url.includes('amazon.')) {
      const countryCode = this.extractCountryFromAmazonUrl(url);
      const scraper = new AmazonScraper(countryCode);
      return await this.extractWithScraper(page, scraper);
    }
    
    if (url.includes('dm.') || url.includes('dm-drogeriemarkt.')) {
      const countryCode = this.extractCountryFromDMUrl(url);
      const scraper = new DMScraper(countryCode);
      return await this.extractWithScraper(page, scraper);
    }

    // Generic extraction for unknown sites
    return await this.genericProductExtraction(page, url);
  }

  private async extractWithScraper(page: any, scraper: any): Promise<ScrapedProduct | null> {
    try {
      return await page.evaluate(() => {
        // This would use the specific scraper's selectors
        const nameElement = document.querySelector('h1, .product-title, [data-testid="product-title"]');
        const priceElement = document.querySelector('.a-price, .price, [data-testid="price"]');
        const imageElement = document.querySelector('img[data-testid="product-image"], .product-image img');

        const name = nameElement?.textContent?.trim() || '';
        const priceText = priceElement?.textContent?.trim() || '0';
        const imageUrl = imageElement?.getAttribute('src') || '';

        if (name && priceText) {
          return {
            name,
            price: parseFloat(priceText.replace(/[^\d.,]/g, '').replace(',', '.')),
            currency: 'EUR', // Default, should be detected
            inStock: true,
            productUrl: window.location.href,
            imageUrl,
          };
        }

        return null;
      });
    } catch (error) {
      console.error('Scraper extraction error:', error);
      return null;
    }
  }

  private async genericProductExtraction(page: any, url: string): Promise<ScrapedProduct | null> {
    return await page.evaluate(() => {
      // Generic selectors for common e-commerce patterns
      const titleSelectors = [
        'h1',
        '.product-title',
        '.product-name',
        '[data-testid*="title"]',
        '.title',
        '.product-heading'
      ];

      const priceSelectors = [
        '.price',
        '.product-price',
        '[data-testid*="price"]',
        '.cost',
        '.amount',
        '.value'
      ];

      const imageSelectors = [
        '.product-image img',
        '.product-photo img',
        '[data-testid*="image"] img',
        '.main-image img'
      ];

      let name = '';
      let priceText = '';
      let imageUrl = '';

      // Find product name
      for (const selector of titleSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent) {
          name = element.textContent.trim();
          break;
        }
      }

      // Find price
      for (const selector of priceSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent) {
          priceText = element.textContent.trim();
          break;
        }
      }

      // Find image
      for (const selector of imageSelectors) {
        const element = document.querySelector(selector) as HTMLImageElement;
        if (element && element.src) {
          imageUrl = element.src;
          break;
        }
      }

      if (name && priceText) {
        return {
          name,
          price: parseFloat(priceText.replace(/[^\d.,]/g, '').replace(',', '.')),
          currency: 'EUR',
          inStock: true,
          productUrl: window.location.href,
          imageUrl,
        };
      }

      return null;
    });
  }

  private extractCountryFromAmazonUrl(url: string): string {
    if (url.includes('amazon.de')) return 'DE';
    if (url.includes('amazon.fr')) return 'FR';
    if (url.includes('amazon.it')) return 'IT';
    if (url.includes('amazon.es')) return 'ES';
    if (url.includes('amazon.nl')) return 'NL';
    return 'DE'; // Default
  }

  private extractCountryFromDMUrl(url: string): string {
    if (url.includes('dm-drogeriemarkt.at')) return 'AT';
    if (url.includes('dm.ch')) return 'CH';
    return 'DE'; // Default
  }

  async addScrapingJob(job: Omit<EnhancedScrapingJob, 'id' | 'created_at'>): Promise<string> {
    const jobId = `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const enhancedJob: EnhancedScrapingJob = {
      ...job,
      id: jobId,
      created_at: new Date(),
    };

    this.jobQueue.set(jobId, enhancedJob);
    
    // Queue the job
    if (this.cluster) {
      this.cluster.queue(enhancedJob);
      console.log(`📋 Queued scraping job: ${jobId} (${job.urls.length} URLs)`);
    }

    return jobId;
  }

  async getJobResults(jobId: string): Promise<ScrapingResult[]> {
    return this.results.get(jobId) || [];
  }

  async retryFailedJob(jobId: string): Promise<void> {
    const job = this.jobQueue.get(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    if (job.retry_count >= job.max_retries) {
      throw new Error(`Job ${jobId} has exceeded maximum retries`);
    }

    job.retry_count++;
    
    if (this.cluster) {
      this.cluster.queue(job);
      console.log(`🔄 Retrying job: ${jobId} (attempt ${job.retry_count})`);
    }
  }

  getClusterStats() {
    if (!this.cluster) return null;

    return {
      queue_size: this.jobQueue.size,
      workers_busy: (this.cluster as any).workersBusy || 0,
      workers_free: (this.cluster as any).workersFree || 0,
      total_workers: this.concurrency,
      proxy_stats: this.proxyService.getProxyStats(),
      captcha_stats: this.captchaSolver.getStats(),
    };
  }

  async shutdown(): Promise<void> {
    console.log('🛑 Shutting down enhanced scraping service...');
    
    if (this.cluster) {
      await this.cluster.idle();
      await this.cluster.close();
    }

    await this.proxyService.cleanup();
    console.log('✅ Enhanced scraping service shutdown complete');
  }
}

export const enhancedScrapingService = new EnhancedScrapingService();
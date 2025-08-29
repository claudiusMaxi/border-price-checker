import Captcha2 from '2captcha';

export interface CaptchaChallenge {
  type: 'recaptcha_v2' | 'recaptcha_v3' | 'hcaptcha' | 'image' | 'text';
  site_key?: string;
  page_url?: string;
  image_base64?: string;
  text?: string;
  score_threshold?: number;
  action?: string;
}

export interface CaptchaSolution {
  solution: string;
  cost: number;
  solve_time: number;
}

export class CaptchaSolver {
  private solver: Captcha2;
  private isEnabled: boolean;
  private dailyBudget: number = 10; // $10 daily limit
  private dailySpent: number = 0;
  private solveAttempts: number = 0;
  private successfulSolves: number = 0;

  constructor() {
    const apiKey = process.env.TWOCAPTCHA_API_KEY;
    this.isEnabled = !!apiKey && apiKey !== 'disabled';
    
    if (this.isEnabled) {
      this.solver = new Captcha2.Solver(apiKey);
      this.resetDailyStats();
    } else {
      console.warn('⚠️ CAPTCHA solving disabled - no API key provided');
    }
  }

  async solveCaptcha(challenge: CaptchaChallenge): Promise<CaptchaSolution | null> {
    if (!this.isEnabled) {
      console.log('🚫 CAPTCHA solving disabled');
      return null;
    }

    if (this.dailySpent >= this.dailyBudget) {
      console.warn('🚫 Daily CAPTCHA budget exceeded');
      return null;
    }

    const startTime = Date.now();
    this.solveAttempts++;

    try {
      let solution: string;
      let estimatedCost: number;

      switch (challenge.type) {
        case 'recaptcha_v2':
          solution = await this.solveRecaptchaV2(challenge);
          estimatedCost = 0.002; // $0.002 per solve
          break;

        case 'recaptcha_v3':
          solution = await this.solveRecaptchaV3(challenge);
          estimatedCost = 0.004; // $0.004 per solve
          break;

        case 'hcaptcha':
          solution = await this.solveHCaptcha(challenge);
          estimatedCost = 0.002;
          break;

        case 'image':
          solution = await this.solveImageCaptcha(challenge);
          estimatedCost = 0.001;
          break;

        case 'text':
          solution = await this.solveTextCaptcha(challenge);
          estimatedCost = 0.0005;
          break;

        default:
          throw new Error(`Unsupported CAPTCHA type: ${challenge.type}`);
      }

      const solveTime = Date.now() - startTime;
      this.successfulSolves++;
      this.dailySpent += estimatedCost;

      console.log(`✅ CAPTCHA solved in ${solveTime}ms (${challenge.type})`);
      
      return {
        solution,
        cost: estimatedCost,
        solve_time: solveTime,
      };

    } catch (error) {
      console.error('❌ CAPTCHA solving failed:', error);
      
      // Log specific error types for monitoring
      if (error.message?.includes('ERROR_NO_SLOT_AVAILABLE')) {
        console.warn('⏳ No CAPTCHA workers available, retrying later');
      } else if (error.message?.includes('ERROR_ZERO_BALANCE')) {
        console.error('💰 CAPTCHA service balance depleted');
        this.isEnabled = false;
      }

      return null;
    }
  }

  private async solveRecaptchaV2(challenge: CaptchaChallenge): Promise<string> {
    if (!challenge.site_key || !challenge.page_url) {
      throw new Error('reCAPTCHA v2 requires site_key and page_url');
    }

    const result = await this.solver.recaptcha({
      googlekey: challenge.site_key,
      pageurl: challenge.page_url,
    });

    return result.data;
  }

  private async solveRecaptchaV3(challenge: CaptchaChallenge): Promise<string> {
    if (!challenge.site_key || !challenge.page_url) {
      throw new Error('reCAPTCHA v3 requires site_key and page_url');
    }

    const result = await this.solver.recaptchaV3({
      googlekey: challenge.site_key,
      pageurl: challenge.page_url,
      action: challenge.action || 'submit',
      min_score: challenge.score_threshold || 0.3,
    });

    return result.data;
  }

  private async solveHCaptcha(challenge: CaptchaChallenge): Promise<string> {
    if (!challenge.site_key || !challenge.page_url) {
      throw new Error('hCaptcha requires site_key and page_url');
    }

    const result = await this.solver.hcaptcha({
      sitekey: challenge.site_key,
      pageurl: challenge.page_url,
    });

    return result.data;
  }

  private async solveImageCaptcha(challenge: CaptchaChallenge): Promise<string> {
    if (!challenge.image_base64) {
      throw new Error('Image CAPTCHA requires image_base64');
    }

    const result = await this.solver.imageCaptcha({
      body: challenge.image_base64,
    });

    return result.data;
  }

  private async solveTextCaptcha(challenge: CaptchaChallenge): Promise<string> {
    if (!challenge.text) {
      throw new Error('Text CAPTCHA requires text');
    }

    const result = await this.solver.textCaptcha({
      textcaptcha: challenge.text,
    });

    return result.data;
  }

  async detectCaptcha(page: any): Promise<CaptchaChallenge | null> {
    try {
      // Check for reCAPTCHA v2
      const recaptchaV2 = await page.$('.g-recaptcha, [data-sitekey]');
      if (recaptchaV2) {
        const siteKey = await page.evaluate(() => {
          const element = document.querySelector('.g-recaptcha, [data-sitekey]');
          return element?.getAttribute('data-sitekey') || element?.getAttribute('data-site-key');
        });

        if (siteKey) {
          return {
            type: 'recaptcha_v2',
            site_key: siteKey,
            page_url: page.url(),
          };
        }
      }

      // Check for reCAPTCHA v3
      const recaptchaV3Script = await page.$('script[src*="recaptcha/api.js"]');
      if (recaptchaV3Script) {
        const siteKey = await page.evaluate(() => {
          // Look for grecaptcha.execute calls in page scripts
          const scripts = Array.from(document.querySelectorAll('script'));
          for (const script of scripts) {
            const match = script.innerHTML.match(/grecaptcha\.execute\(['"]([^'"]+)['"]/);
            if (match) return match[1];
          }
          return null;
        });

        if (siteKey) {
          return {
            type: 'recaptcha_v3',
            site_key: siteKey,
            page_url: page.url(),
            action: 'submit',
            score_threshold: 0.5,
          };
        }
      }

      // Check for hCaptcha
      const hcaptcha = await page.$('.h-captcha, [data-hcaptcha-site-key]');
      if (hcaptcha) {
        const siteKey = await page.evaluate(() => {
          const element = document.querySelector('.h-captcha, [data-hcaptcha-site-key]');
          return element?.getAttribute('data-hcaptcha-site-key') || element?.getAttribute('data-sitekey');
        });

        if (siteKey) {
          return {
            type: 'hcaptcha',
            site_key: siteKey,
            page_url: page.url(),
          };
        }
      }

      // Check for image CAPTCHAs
      const imageCaptcha = await page.$('img[src*="captcha"], img[alt*="captcha"], .captcha-image');
      if (imageCaptcha) {
        const imageBase64 = await page.evaluate((img) => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          ctx.drawImage(img, 0, 0);
          return canvas.toDataURL('image/png').split(',')[1];
        }, imageCaptcha);

        return {
          type: 'image',
          image_base64: imageBase64,
        };
      }

      // Check for common CAPTCHA indicators
      const captchaKeywords = ['captcha', 'challenge', 'verify', 'robot', 'human'];
      const hasCaptchaText = await page.evaluate((keywords) => {
        const text = document.body.innerText.toLowerCase();
        return keywords.some(keyword => text.includes(keyword));
      }, captchaKeywords);

      if (hasCaptchaText) {
        console.log('🤖 Potential CAPTCHA detected by text analysis');
      }

      return null;
    } catch (error) {
      console.error('CAPTCHA detection error:', error);
      return null;
    }
  }

  async bypassCloudflare(page: any): Promise<boolean> {
    try {
      // Wait for Cloudflare challenge to appear
      await page.waitForSelector('.cf-browser-verification', { timeout: 5000 });
      console.log('☁️ Cloudflare challenge detected');

      // Wait for automatic challenge completion
      await page.waitForFunction(
        () => !document.querySelector('.cf-browser-verification'),
        { timeout: 30000 }
      );

      console.log('✅ Cloudflare challenge bypassed');
      return true;
    } catch (error) {
      // No Cloudflare challenge or bypass failed
      return false;
    }
  }

  async solveCaptchaOnPage(page: any): Promise<boolean> {
    const challenge = await this.detectCaptcha(page);
    if (!challenge) return true; // No CAPTCHA found

    console.log(`🧩 CAPTCHA detected: ${challenge.type}`);
    const solution = await this.solveCaptcha(challenge);
    
    if (!solution) {
      console.error('❌ Failed to solve CAPTCHA');
      return false;
    }

    // Submit the CAPTCHA solution
    try {
      switch (challenge.type) {
        case 'recaptcha_v2':
          await page.evaluate((token) => {
            const callback = window.grecaptchaCallback || window.onRecaptchaSuccess;
            if (callback) callback(token);
            
            // Also set the response directly
            const textarea = document.querySelector('textarea[name="g-recaptcha-response"]');
            if (textarea) {
              textarea.value = token;
              textarea.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }, solution.solution);
          break;

        case 'recaptcha_v3':
          await page.evaluate((token) => {
            // reCAPTCHA v3 tokens are typically handled automatically
            window.grecaptchaV3Token = token;
          }, solution.solution);
          break;

        case 'hcaptcha':
          await page.evaluate((token) => {
            const textarea = document.querySelector('textarea[name="h-captcha-response"]');
            if (textarea) {
              textarea.value = token;
              textarea.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }, solution.solution);
          break;

        case 'image':
        case 'text':
          // Find the input field and enter the solution
          const inputField = await page.$('input[type="text"][name*="captcha"], input[type="text"].captcha');
          if (inputField) {
            await inputField.type(solution.solution);
          }
          break;
      }

      // Try to submit the form
      const submitButton = await page.$('button[type="submit"], input[type="submit"], .submit-btn');
      if (submitButton) {
        await submitButton.click();
        await page.waitForNavigation({ timeout: 10000 });
      }

      console.log('✅ CAPTCHA solution submitted');
      return true;
    } catch (error) {
      console.error('❌ Failed to submit CAPTCHA solution:', error);
      return false;
    }
  }

  getStats(): {
    is_enabled: boolean;
    daily_budget: number;
    daily_spent: number;
    solve_attempts: number;
    successful_solves: number;
    success_rate: number;
  } {
    return {
      is_enabled: this.isEnabled,
      daily_budget: this.dailyBudget,
      daily_spent: this.dailySpent,
      solve_attempts: this.solveAttempts,
      successful_solves: this.successfulSolves,
      success_rate: this.solveAttempts > 0 ? (this.successfulSolves / this.solveAttempts) * 100 : 0,
    };
  }

  private resetDailyStats(): void {
    // Reset daily stats at midnight
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    const msUntilMidnight = tomorrow.getTime() - now.getTime();

    setTimeout(() => {
      this.dailySpent = 0;
      this.solveAttempts = 0;
      this.successfulSolves = 0;
      console.log('🔄 Daily CAPTCHA stats reset');
      
      // Set up daily reset interval
      setInterval(() => {
        this.dailySpent = 0;
        this.solveAttempts = 0;
        this.successfulSolves = 0;
        console.log('🔄 Daily CAPTCHA stats reset');
      }, 24 * 60 * 60 * 1000);
    }, msUntilMidnight);
  }

  updateBudget(newBudget: number): void {
    this.dailyBudget = newBudget;
    console.log(`💰 Daily CAPTCHA budget updated to $${newBudget}`);
  }
}

export const captchaSolver = new CaptchaSolver();
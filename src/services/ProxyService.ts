import { createServer as createProxyServer } from 'proxy-chain';

export interface ProxyConfig {
  host: string;
  port: number;
  username?: string;
  password?: string;
  country?: string;
  type: 'http' | 'socks4' | 'socks5';
  success_rate: number;
  response_time_ms: number;
  last_used: Date;
  is_active: boolean;
}

export interface ProxyStats {
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  avg_response_time: number;
  blocked_count: number;
  captcha_count: number;
}

export class ProxyService {
  private proxies: Map<string, ProxyConfig> = new Map();
  private proxyStats: Map<string, ProxyStats> = new Map();
  private currentProxyIndex = 0;
  private proxyRotationInterval = 5; // Switch proxy every 5 requests
  private requestCount = 0;
  private proxyServer: any = null;

  constructor() {
    this.initializeProxies();
    this.startProxyHealthCheck();
  }

  private async initializeProxies(): Promise<void> {
    // Load proxy configurations from environment or database
    const proxyList = process.env.PROXY_LIST?.split(',') || [];
    const proxyCredentials = process.env.PROXY_CREDENTIALS?.split(',') || [];

    for (let i = 0; i < proxyList.length; i++) {
      const [host, port] = proxyList[i].split(':');
      const [username, password] = proxyCredentials[i]?.split(':') || [];

      const proxyId = `${host}:${port}`;
      this.proxies.set(proxyId, {
        host,
        port: parseInt(port),
        username,
        password,
        type: 'http',
        success_rate: 100,
        response_time_ms: 0,
        last_used: new Date(0),
        is_active: true,
      });

      this.proxyStats.set(proxyId, {
        total_requests: 0,
        successful_requests: 0,
        failed_requests: 0,
        avg_response_time: 0,
        blocked_count: 0,
        captcha_count: 0,
      });
    }

    // Add some free proxy sources (for testing only - paid proxies recommended for production)
    await this.loadFreeProxies();
  }

  private async loadFreeProxies(): Promise<void> {
    // This would typically fetch from proxy services like:
    // - BrightData (Luminati)
    // - Oxylabs
    // - ProxyMesh
    // - SmartProxy
    
    const freeProxyAPIs = [
      'https://www.proxy-list.download/api/v1/get?type=http',
      'https://api.proxyscrape.com/v2/?request=get&protocol=http',
    ];

    for (const apiUrl of freeProxyAPIs) {
      try {
        const response = await fetch(apiUrl);
        const proxyText = await response.text();
        const proxies = proxyText.split('\n').filter(line => line.includes(':'));

        for (const proxyLine of proxies.slice(0, 10)) { // Limit to 10 per source
          const [host, port] = proxyLine.trim().split(':');
          if (host && port) {
            const proxyId = `${host}:${port}`;
            if (!this.proxies.has(proxyId)) {
              this.proxies.set(proxyId, {
                host,
                port: parseInt(port),
                type: 'http',
                success_rate: 0, // Unknown for free proxies
                response_time_ms: 0,
                last_used: new Date(0),
                is_active: false, // Will be tested
              });

              this.proxyStats.set(proxyId, {
                total_requests: 0,
                successful_requests: 0,
                failed_requests: 0,
                avg_response_time: 0,
                blocked_count: 0,
                captcha_count: 0,
              });
            }
          }
        }
      } catch (error) {
        console.error(`Failed to load proxies from ${apiUrl}:`, error);
      }
    }

    console.log(`🔄 Loaded ${this.proxies.size} proxies total`);
  }

  getNextProxy(): ProxyConfig | null {
    const activeProxies = Array.from(this.proxies.values()).filter(p => p.is_active);
    
    if (activeProxies.length === 0) {
      console.warn('⚠️ No active proxies available');
      return null;
    }

    // Rotate proxy based on request count
    if (this.requestCount % this.proxyRotationInterval === 0) {
      this.currentProxyIndex = (this.currentProxyIndex + 1) % activeProxies.length;
    }

    this.requestCount++;
    const selectedProxy = activeProxies[this.currentProxyIndex];
    selectedProxy.last_used = new Date();

    return selectedProxy;
  }

  getBestProxy(criteria: {
    min_success_rate?: number;
    max_response_time?: number;
    country?: string;
    exclude_recent?: boolean;
  } = {}): ProxyConfig | null {
    const {
      min_success_rate = 80,
      max_response_time = 5000,
      country,
      exclude_recent = true
    } = criteria;

    let candidates = Array.from(this.proxies.values()).filter(proxy => {
      if (!proxy.is_active) return false;
      if (proxy.success_rate < min_success_rate) return false;
      if (proxy.response_time_ms > max_response_time) return false;
      if (country && proxy.country !== country) return false;
      
      // Avoid recently used proxies
      if (exclude_recent) {
        const timeSinceLastUse = Date.now() - proxy.last_used.getTime();
        if (timeSinceLastUse < 60000) return false; // 1 minute
      }

      return true;
    });

    if (candidates.length === 0) {
      // Fallback to any active proxy
      candidates = Array.from(this.proxies.values()).filter(p => p.is_active);
    }

    if (candidates.length === 0) return null;

    // Sort by success rate and response time
    candidates.sort((a, b) => {
      const scoreA = a.success_rate - (a.response_time_ms / 100);
      const scoreB = b.success_rate - (b.response_time_ms / 100);
      return scoreB - scoreA;
    });

    const selectedProxy = candidates[0];
    selectedProxy.last_used = new Date();
    return selectedProxy;
  }

  generateProxyUrl(proxy: ProxyConfig): string {
    const auth = proxy.username && proxy.password ? 
      `${proxy.username}:${proxy.password}@` : '';
    
    return `${proxy.type}://${auth}${proxy.host}:${proxy.port}`;
  }

  async createProxyTunnel(targetUrl: string, proxy: ProxyConfig): Promise<string> {
    try {
      if (!this.proxyServer) {
        this.proxyServer = createProxyServer({
          port: 8000,
          prepareRequestFunction: ({ request, username, password, hostname, port }) => {
            return {
              upstreamProxyUrl: this.generateProxyUrl(proxy),
            };
          },
        });

        await this.proxyServer.listen();
      }

      return `http://localhost:8000`;
    } catch (error) {
      console.error('Failed to create proxy tunnel:', error);
      throw error;
    }
  }

  async recordProxyResult(
    proxyId: string,
    success: boolean,
    responseTime: number,
    errorType?: 'blocked' | 'captcha' | 'timeout' | 'connection'
  ): Promise<void> {
    const proxy = this.proxies.get(proxyId);
    const stats = this.proxyStats.get(proxyId);

    if (!proxy || !stats) return;

    stats.total_requests++;
    
    if (success) {
      stats.successful_requests++;
    } else {
      stats.failed_requests++;
      
      switch (errorType) {
        case 'blocked':
          stats.blocked_count++;
          break;
        case 'captcha':
          stats.captcha_count++;
          break;
      }
    }

    // Update success rate
    proxy.success_rate = (stats.successful_requests / stats.total_requests) * 100;

    // Update average response time
    const totalTime = stats.avg_response_time * (stats.total_requests - 1);
    stats.avg_response_time = (totalTime + responseTime) / stats.total_requests;
    proxy.response_time_ms = stats.avg_response_time;

    // Deactivate proxy if performance is poor
    if (stats.total_requests >= 10 && proxy.success_rate < 30) {
      proxy.is_active = false;
      console.warn(`🚫 Deactivated low-performance proxy: ${proxyId}`);
    }

    // Temporarily deactivate if too many blocks/captchas
    if (stats.blocked_count + stats.captcha_count >= 5) {
      proxy.is_active = false;
      // Reactivate after 1 hour
      setTimeout(() => {
        proxy.is_active = true;
        stats.blocked_count = 0;
        stats.captcha_count = 0;
        console.log(`✅ Reactivated proxy: ${proxyId}`);
      }, 3600000);
    }
  }

  private async testProxy(proxy: ProxyConfig): Promise<boolean> {
    try {
      const startTime = Date.now();
      const proxyUrl = this.generateProxyUrl(proxy);

      const response = await fetch('https://httpbin.org/ip', {
        method: 'GET',
        // @ts-ignore - Proxy support varies by environment
        agent: proxyUrl,
        timeout: 10000,
      });

      const responseTime = Date.now() - startTime;
      const result = await response.json();

      if (response.ok && result.origin) {
        proxy.response_time_ms = responseTime;
        proxy.is_active = true;
        return true;
      }
    } catch (error) {
      console.error(`❌ Proxy test failed for ${proxy.host}:${proxy.port}:`, error);
    }

    proxy.is_active = false;
    return false;
  }

  private startProxyHealthCheck(): void {
    setInterval(async () => {
      console.log('🔍 Running proxy health check...');
      
      const proxiesToTest = Array.from(this.proxies.values())
        .filter(proxy => !proxy.is_active || Date.now() - proxy.last_used.getTime() > 3600000);

      let testedCount = 0;
      let activeCount = 0;

      for (const proxy of proxiesToTest.slice(0, 10)) { // Test 10 proxies per interval
        const isWorking = await this.testProxy(proxy);
        if (isWorking) activeCount++;
        testedCount++;

        // Add delay between tests
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      const totalActive = Array.from(this.proxies.values()).filter(p => p.is_active).length;
      console.log(`🔍 Proxy health check completed: ${activeCount}/${testedCount} newly active, ${totalActive} total active`);
    }, 300000); // Every 5 minutes
  }

  getProxyStats(): {
    total: number;
    active: number;
    blocked: number;
    avg_success_rate: number;
    best_proxies: Array<{ id: string; success_rate: number; response_time: number }>;
  } {
    const proxies = Array.from(this.proxies.entries());
    const total = proxies.length;
    const active = proxies.filter(([_, proxy]) => proxy.is_active).length;
    const blocked = proxies.filter(([_, proxy]) => !proxy.is_active).length;

    const avgSuccessRate = proxies.reduce((sum, [_, proxy]) => sum + proxy.success_rate, 0) / total;

    const bestProxies = proxies
      .filter(([_, proxy]) => proxy.is_active)
      .map(([id, proxy]) => ({
        id,
        success_rate: proxy.success_rate,
        response_time: proxy.response_time_ms
      }))
      .sort((a, b) => b.success_rate - a.success_rate)
      .slice(0, 10);

    return {
      total,
      active,
      blocked,
      avg_success_rate: avgSuccessRate,
      best_proxies: bestProxies
    };
  }

  async rotateUserAgent(): Promise<string> {
    const userAgents = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:120.0) Gecko/20100101 Firefox/120.0',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    ];

    return userAgents[Math.floor(Math.random() * userAgents.length)];
  }

  async cleanup(): Promise<void> {
    if (this.proxyServer) {
      await this.proxyServer.close();
      this.proxyServer = null;
    }
  }
}

export const proxyService = new ProxyService();
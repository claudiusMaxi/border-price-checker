import { db } from '@/config/database';
import { esClient, ES_INDICES } from '@/config/elasticsearch';
import { redisClient } from '@/config/redis';

export interface SystemMetrics {
  timestamp: Date;
  cpu_usage: number;
  memory_usage: number;
  disk_usage: number;
  active_connections: number;
  response_time_avg: number;
  error_rate: number;
}

export interface ScrapingMetrics {
  total_scrapers_active: number;
  successful_scrapes_24h: number;
  failed_scrapes_24h: number;
  avg_scrape_time: number;
  captchas_encountered: number;
  proxies_blocked: number;
  products_updated: number;
}

export interface BusinessMetrics {
  daily_active_users: number;
  searches_performed: number;
  products_compared: number;
  affiliate_clicks: number;
  revenue_generated: number;
  new_products_added: number;
  price_alerts_sent: number;
}

export interface PerformanceAlert {
  id: string;
  type: 'error_rate' | 'response_time' | 'scraping_failure' | 'database' | 'custom';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  metric_value: number;
  threshold: number;
  timestamp: Date;
  resolved: boolean;
  resolved_at?: Date;
}

export class MonitoringService {
  private metricsCollectionInterval = 60000; // 1 minute
  private alertThresholds = {
    error_rate: 5, // 5% error rate
    response_time: 2000, // 2 second average response time
    memory_usage: 85, // 85% memory usage
    disk_usage: 90, // 90% disk usage
    scraping_success_rate: 70, // 70% minimum success rate
  };

  private activeAlerts: Map<string, PerformanceAlert> = new Map();

  constructor() {
    this.startMetricsCollection();
    this.setupAlertSystem();
  }

  private async startMetricsCollection(): Promise<void> {
    setInterval(async () => {
      try {
        await Promise.all([
          this.collectSystemMetrics(),
          this.collectScrapingMetrics(),
          this.collectBusinessMetrics(),
        ]);
      } catch (error) {
        console.error('❌ Metrics collection error:', error);
      }
    }, this.metricsCollectionInterval);

    console.log('📊 Metrics collection started');
  }

  private async collectSystemMetrics(): Promise<void> {
    const metrics: SystemMetrics = {
      timestamp: new Date(),
      cpu_usage: await this.getCPUUsage(),
      memory_usage: await this.getMemoryUsage(),
      disk_usage: await this.getDiskUsage(),
      active_connections: await this.getActiveConnections(),
      response_time_avg: await this.getAverageResponseTime(),
      error_rate: await this.getErrorRate(),
    };

    // Store in Elasticsearch
    await esClient.index({
      index: `${ES_INDICES.ANALYTICS}-system-${new Date().toISOString().split('T')[0]}`,
      document: metrics,
    });

    // Check for alerts
    await this.checkSystemAlerts(metrics);
  }

  private async collectScrapingMetrics(): Promise<void> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const metrics: ScrapingMetrics = {
      total_scrapers_active: await this.getActiveScrapersCount(),
      successful_scrapes_24h: await this.getScrapingCount(twentyFourHoursAgo, true),
      failed_scrapes_24h: await this.getScrapingCount(twentyFourHoursAgo, false),
      avg_scrape_time: await this.getAverageScrapingTime(),
      captchas_encountered: await this.getCaptchaCount(twentyFourHoursAgo),
      proxies_blocked: await this.getBlockedProxyCount(),
      products_updated: await this.getProductUpdatesCount(twentyFourHoursAgo),
    };

    await esClient.index({
      index: `${ES_INDICES.ANALYTICS}-scraping-${new Date().toISOString().split('T')[0]}`,
      document: {
        timestamp: new Date(),
        ...metrics,
      },
    });

    await this.checkScrapingAlerts(metrics);
  }

  private async collectBusinessMetrics(): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    
    const metrics: BusinessMetrics = {
      daily_active_users: await this.getDailyActiveUsers(today),
      searches_performed: await this.getSearchCount(today),
      products_compared: await this.getComparisonCount(today),
      affiliate_clicks: await this.getAffiliateClickCount(today),
      revenue_generated: await this.getRevenueGenerated(today),
      new_products_added: await this.getNewProductsCount(today),
      price_alerts_sent: await this.getPriceAlertsCount(today),
    };

    await esClient.index({
      index: `${ES_INDICES.ANALYTICS}-business-${today}`,
      document: {
        timestamp: new Date(),
        ...metrics,
      },
    });
  }

  private async getCPUUsage(): Promise<number> {
    // In a real implementation, this would use OS-specific APIs
    // For now, return a simulated value
    return Math.random() * 100;
  }

  private async getMemoryUsage(): Promise<number> {
    const used = process.memoryUsage();
    const totalMemory = require('os').totalmem();
    return (used.rss / totalMemory) * 100;
  }

  private async getDiskUsage(): Promise<number> {
    // Simulated disk usage
    return Math.random() * 100;
  }

  private async getActiveConnections(): Promise<number> {
    try {
      const info = await redisClient.info('clients');
      const match = info.match(/connected_clients:(\d+)/);
      return match ? parseInt(match[1]) : 0;
    } catch (error) {
      return 0;
    }
  }

  private async getAverageResponseTime(): Promise<number> {
    // This would typically be collected from request middleware
    return Math.random() * 3000; // Simulated
  }

  private async getErrorRate(): Promise<number> {
    // Calculate error rate from logs or metrics
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    
    try {
      const response = await esClient.search({
        index: `border_price_checker_logs-*`,
        query: {
          range: {
            timestamp: {
              gte: oneHourAgo.toISOString(),
            }
          }
        },
        aggs: {
          error_rate: {
            terms: {
              field: 'level'
            }
          }
        }
      });

      const buckets = response.aggregations?.error_rate?.buckets || [];
      const totalRequests = buckets.reduce((sum: number, bucket: any) => sum + bucket.doc_count, 0);
      const errorRequests = buckets.find((bucket: any) => bucket.key === 'error')?.doc_count || 0;

      return totalRequests > 0 ? (errorRequests / totalRequests) * 100 : 0;
    } catch (error) {
      return 0;
    }
  }

  private async getActiveScrapersCount(): Promise<number> {
    // This would come from your scraping cluster
    return 3; // Simulated
  }

  private async getScrapingCount(since: Date, success: boolean): Promise<number> {
    try {
      const result = await db('store_reliability_metrics')
        .sum(success ? 'successful_scrapes as count' : 'scraping_attempts - successful_scrapes as count')
        .where('date', '>=', since.toISOString().split('T')[0])
        .first();

      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getAverageScrapingTime(): Promise<number> {
    try {
      const result = await db('store_reliability_metrics')
        .avg('avg_response_time_ms as avg_time')
        .where('date', '>=', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0])
        .first();

      return parseFloat(result?.avg_time || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getCaptchaCount(since: Date): Promise<number> {
    try {
      const result = await db('store_reliability_metrics')
        .sum('captcha_encounters as count')
        .where('date', '>=', since.toISOString().split('T')[0])
        .first();

      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getBlockedProxyCount(): Promise<number> {
    try {
      const result = await db('store_reliability_metrics')
        .sum('blocked_requests as count')
        .where('date', '>=', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0])
        .first();

      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getProductUpdatesCount(since: Date): Promise<number> {
    try {
      const result = await db('prices')
        .count('* as count')
        .where('created_at', '>=', since)
        .first();

      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getDailyActiveUsers(date: string): Promise<number> {
    // This would come from user activity tracking
    return Math.floor(Math.random() * 1000) + 500; // Simulated
  }

  private async getSearchCount(date: string): Promise<number> {
    try {
      const response = await esClient.count({
        index: ES_INDICES.ANALYTICS,
        query: {
          bool: {
            must: [
              { term: { event_type: 'search' } },
              {
                range: {
                  timestamp: {
                    gte: `${date}T00:00:00Z`,
                    lt: `${date}T23:59:59Z`,
                  }
                }
              }
            ]
          }
        }
      });

      return response.count;
    } catch (error) {
      return 0;
    }
  }

  private async getComparisonCount(date: string): Promise<number> {
    try {
      const result = await db('products')
        .join('prices', 'products.id', 'prices.product_id')
        .where('prices.created_at', '>=', `${date}T00:00:00Z`)
        .where('prices.created_at', '<', `${date}T23:59:59Z`)
        .countDistinct('products.id as count')
        .first();

      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getAffiliateClickCount(date: string): Promise<number> {
    try {
      const result = await db('affiliate_clicks')
        .count('* as count')
        .where('clicked_at', '>=', `${date}T00:00:00Z`)
        .where('clicked_at', '<', `${date}T23:59:59Z`)
        .first();

      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getRevenueGenerated(date: string): Promise<number> {
    try {
      const result = await db('affiliate_conversions')
        .sum('commission_amount as total')
        .where('converted_at', '>=', `${date}T00:00:00Z`)
        .where('converted_at', '<', `${date}T23:59:59Z`)
        .first();

      return parseFloat(result?.total || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getNewProductsCount(date: string): Promise<number> {
    try {
      const result = await db('products')
        .count('* as count')
        .where('created_at', '>=', `${date}T00:00:00Z`)
        .where('created_at', '<', `${date}T23:59:59Z`)
        .first();

      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getPriceAlertsCount(date: string): Promise<number> {
    // This would track actual alert emails sent
    return Math.floor(Math.random() * 50); // Simulated
  }

  private async checkSystemAlerts(metrics: SystemMetrics): Promise<void> {
    const alerts: PerformanceAlert[] = [];

    if (metrics.error_rate > this.alertThresholds.error_rate) {
      alerts.push({
        id: `error_rate_${Date.now()}`,
        type: 'error_rate',
        severity: metrics.error_rate > 10 ? 'critical' : 'high',
        message: `High error rate: ${metrics.error_rate.toFixed(2)}%`,
        metric_value: metrics.error_rate,
        threshold: this.alertThresholds.error_rate,
        timestamp: new Date(),
        resolved: false,
      });
    }

    if (metrics.response_time_avg > this.alertThresholds.response_time) {
      alerts.push({
        id: `response_time_${Date.now()}`,
        type: 'response_time',
        severity: metrics.response_time_avg > 5000 ? 'critical' : 'high',
        message: `Slow response time: ${metrics.response_time_avg.toFixed(0)}ms`,
        metric_value: metrics.response_time_avg,
        threshold: this.alertThresholds.response_time,
        timestamp: new Date(),
        resolved: false,
      });
    }

    if (metrics.memory_usage > this.alertThresholds.memory_usage) {
      alerts.push({
        id: `memory_usage_${Date.now()}`,
        type: 'database',
        severity: metrics.memory_usage > 95 ? 'critical' : 'high',
        message: `High memory usage: ${metrics.memory_usage.toFixed(1)}%`,
        metric_value: metrics.memory_usage,
        threshold: this.alertThresholds.memory_usage,
        timestamp: new Date(),
        resolved: false,
      });
    }

    for (const alert of alerts) {
      await this.triggerAlert(alert);
    }
  }

  private async checkScrapingAlerts(metrics: ScrapingMetrics): Promise<void> {
    const totalScrapes = metrics.successful_scrapes_24h + metrics.failed_scrapes_24h;
    const successRate = totalScrapes > 0 ? (metrics.successful_scrapes_24h / totalScrapes) * 100 : 0;

    if (successRate < this.alertThresholds.scraping_success_rate) {
      const alert: PerformanceAlert = {
        id: `scraping_failure_${Date.now()}`,
        type: 'scraping_failure',
        severity: successRate < 50 ? 'critical' : 'high',
        message: `Low scraping success rate: ${successRate.toFixed(1)}%`,
        metric_value: successRate,
        threshold: this.alertThresholds.scraping_success_rate,
        timestamp: new Date(),
        resolved: false,
      };

      await this.triggerAlert(alert);
    }
  }

  private async triggerAlert(alert: PerformanceAlert): Promise<void> {
    this.activeAlerts.set(alert.id, alert);

    // Log alert
    console.warn(`🚨 ALERT [${alert.severity.toUpperCase()}]: ${alert.message}`);

    // Store alert in database
    try {
      await db('system_alerts').insert({
        id: alert.id,
        type: alert.type,
        severity: alert.severity,
        message: alert.message,
        metric_value: alert.metric_value,
        threshold: alert.threshold,
        timestamp: alert.timestamp,
        resolved: false,
      });
    } catch (error) {
      console.error('Failed to store alert:', error);
    }

    // Send notifications (email, Slack, etc.)
    await this.sendAlertNotification(alert);
  }

  private async sendAlertNotification(alert: PerformanceAlert): Promise<void> {
    // In a real implementation, you would integrate with:
    // - Email service (SendGrid, AWS SES)
    // - Slack webhook
    // - PagerDuty
    // - Discord webhook
    
    console.log(`📧 Alert notification sent: ${alert.message}`);
  }

  async getDashboardData(timeRange: '1h' | '24h' | '7d' | '30d' = '24h'): Promise<{
    system: any;
    scraping: any;
    business: any;
    alerts: PerformanceAlert[];
  }> {
    const now = new Date();
    let startTime: Date;

    switch (timeRange) {
      case '1h':
        startTime = new Date(now.getTime() - 60 * 60 * 1000);
        break;
      case '24h':
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
    }

    const [systemData, scrapingData, businessData, activeAlerts] = await Promise.all([
      this.getSystemMetrics(startTime, now),
      this.getScrapingMetrics(startTime, now),
      this.getBusinessMetrics(startTime, now),
      this.getActiveAlerts(),
    ]);

    return {
      system: systemData,
      scraping: scrapingData,
      business: businessData,
      alerts: activeAlerts,
    };
  }

  private async getSystemMetrics(startTime: Date, endTime: Date): Promise<any> {
    try {
      const response = await esClient.search({
        index: `border_price_checker_analytics-system-*`,
        query: {
          range: {
            timestamp: {
              gte: startTime.toISOString(),
              lte: endTime.toISOString(),
            }
          }
        },
        sort: [{ timestamp: { order: 'desc' } }],
        size: 100,
      });

      return response.hits.hits.map((hit: any) => hit._source);
    } catch (error) {
      console.error('Failed to get system metrics:', error);
      return [];
    }
  }

  private async getScrapingMetrics(startTime: Date, endTime: Date): Promise<any> {
    try {
      const response = await esClient.search({
        index: `border_price_checker_analytics-scraping-*`,
        query: {
          range: {
            timestamp: {
              gte: startTime.toISOString(),
              lte: endTime.toISOString(),
            }
          }
        },
        sort: [{ timestamp: { order: 'desc' } }],
        size: 100,
      });

      return response.hits.hits.map((hit: any) => hit._source);
    } catch (error) {
      console.error('Failed to get scraping metrics:', error);
      return [];
    }
  }

  private async getBusinessMetrics(startTime: Date, endTime: Date): Promise<any> {
    try {
      const response = await esClient.search({
        index: `border_price_checker_analytics-business-*`,
        query: {
          range: {
            timestamp: {
              gte: startTime.toISOString(),
              lte: endTime.toISOString(),
            }
          }
        },
        sort: [{ timestamp: { order: 'desc' } }],
        size: 100,
      });

      return response.hits.hits.map((hit: any) => hit._source);
    } catch (error) {
      console.error('Failed to get business metrics:', error);
      return [];
    }
  }

  private async getActiveAlerts(): Promise<PerformanceAlert[]> {
    try {
      const alerts = await db('system_alerts')
        .where('resolved', false)
        .orderBy('timestamp', 'desc')
        .limit(50);

      return alerts;
    } catch (error) {
      console.error('Failed to get active alerts:', error);
      return Array.from(this.activeAlerts.values());
    }
  }

  async resolveAlert(alertId: string): Promise<void> {
    const alert = this.activeAlerts.get(alertId);
    if (alert) {
      alert.resolved = true;
      alert.resolved_at = new Date();
      this.activeAlerts.delete(alertId);
    }

    try {
      await db('system_alerts')
        .where('id', alertId)
        .update({
          resolved: true,
          resolved_at: new Date(),
        });
    } catch (error) {
      console.error('Failed to resolve alert:', error);
    }
  }

  private setupAlertSystem(): void {
    // Clean up old alerts every hour
    setInterval(async () => {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      try {
        await db('system_alerts')
          .where('resolved', true)
          .where('resolved_at', '<', oneDayAgo)
          .del();
      } catch (error) {
        console.error('Failed to clean up old alerts:', error);
      }
    }, 3600000); // 1 hour
  }
}

export const monitoringService = new MonitoringService();
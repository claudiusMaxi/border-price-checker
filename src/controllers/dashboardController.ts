import { Request, Response } from 'express';
import { MonitoringService } from '@/services/MonitoringService';
import { proxyService } from '@/services/ProxyService';
import { captchaSolver } from '@/services/CaptchaSolver';
import { productMatchingService } from '@/services/ProductMatchingService';
import { cacheService } from '@/services/CacheService';
import { db } from '@/config/database';

export class DashboardController {
  private monitoringService: MonitoringService;

  constructor() {
    this.monitoringService = new MonitoringService();
  }

  getDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const { timeRange = '24h' } = req.query;
      
      const dashboardData = await this.monitoringService.getDashboardData(
        timeRange as '1h' | '24h' | '7d' | '30d'
      );

      res.json({
        success: true,
        data: dashboardData,
      });
    } catch (error) {
      console.error('Dashboard data error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get dashboard data',
      });
    }
  };

  getSystemHealth = async (req: Request, res: Response): Promise<void> => {
    try {
      const health = {
        timestamp: new Date(),
        overall_status: 'healthy',
        services: {
          database: await this.checkDatabaseHealth(),
          elasticsearch: await this.checkElasticsearchHealth(),
          redis: await this.checkRedisHealth(),
          proxy_service: await this.checkProxyServiceHealth(),
          captcha_service: await this.checkCaptchaServiceHealth(),
        },
        metrics: {
          total_products: await this.getTotalProductsCount(),
          total_stores: await this.getTotalStoresCount(),
          total_prices: await this.getTotalPricesCount(),
          active_users: await this.getActiveUsersCount(),
        },
      };

      // Determine overall status
      const serviceStatuses = Object.values(health.services);
      if (serviceStatuses.some(s => s.status === 'unhealthy')) {
        health.overall_status = 'unhealthy';
      } else if (serviceStatuses.some(s => s.status === 'degraded')) {
        health.overall_status = 'degraded';
      }

      res.json({
        success: true,
        data: health,
      });
    } catch (error) {
      console.error('System health check error:', error);
      res.status(500).json({
        success: false,
        error: 'Health check failed',
      });
    }
  };

  getScrapingStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const scrapingStatus = {
        proxy_stats: proxyService.getProxyStats(),
        captcha_stats: captchaSolver.getStats(),
        store_reliability: await this.getStoreReliabilityStats(),
        recent_scraping_jobs: await this.getRecentScrapingJobs(),
        success_rates: await this.getScrapingSuccessRates(today),
      };

      res.json({
        success: true,
        data: scrapingStatus,
      });
    } catch (error) {
      console.error('Scraping status error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get scraping status',
      });
    }
  };

  getProductMatchingStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const matchingStats = await productMatchingService.getMatchingStats();
      const pendingMatches = await productMatchingService.getProductMatchesForReview(20);

      res.json({
        success: true,
        data: {
          statistics: matchingStats,
          pending_matches: pendingMatches,
        },
      });
    } catch (error) {
      console.error('Product matching status error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get product matching status',
      });
    }
  };

  getCacheStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const cacheStats = await cacheService.getCacheStats();

      res.json({
        success: true,
        data: cacheStats,
      });
    } catch (error) {
      console.error('Cache status error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get cache status',
      });
    }
  };

  resolveAlert = async (req: Request, res: Response): Promise<void> => {
    try {
      const { alertId } = req.params;
      
      await this.monitoringService.resolveAlert(alertId);

      res.json({
        success: true,
        message: 'Alert resolved successfully',
      });
    } catch (error) {
      console.error('Resolve alert error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to resolve alert',
      });
    }
  };

  private async checkDatabaseHealth(): Promise<{ status: string; response_time: number; error?: string }> {
    const startTime = Date.now();
    
    try {
      await db.raw('SELECT 1');
      return {
        status: 'healthy',
        response_time: Date.now() - startTime,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        response_time: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async checkElasticsearchHealth(): Promise<{ status: string; response_time: number; error?: string }> {
    const startTime = Date.now();
    
    try {
      const { esClient } = await import('@/config/elasticsearch');
      await esClient.cluster.health();
      return {
        status: 'healthy',
        response_time: Date.now() - startTime,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        response_time: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async checkRedisHealth(): Promise<{ status: string; response_time: number; error?: string }> {
    const startTime = Date.now();
    
    try {
      const { redisClient } = await import('@/config/redis');
      await redisClient.ping();
      return {
        status: 'healthy',
        response_time: Date.now() - startTime,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        response_time: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async checkProxyServiceHealth(): Promise<{ status: string; stats: any }> {
    const stats = proxyService.getProxyStats();
    
    return {
      status: stats.active > 0 ? 'healthy' : 'degraded',
      stats,
    };
  }

  private async checkCaptchaServiceHealth(): Promise<{ status: string; stats: any }> {
    const stats = captchaSolver.getStats();
    
    return {
      status: stats.is_enabled ? 'healthy' : 'degraded',
      stats,
    };
  }

  private async getTotalProductsCount(): Promise<number> {
    try {
      const result = await db('products').where('is_active', true).count('* as count').first();
      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getTotalStoresCount(): Promise<number> {
    try {
      const result = await db('stores').where('is_active', true).count('* as count').first();
      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getTotalPricesCount(): Promise<number> {
    try {
      const result = await db('prices').count('* as count').first();
      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getActiveUsersCount(): Promise<number> {
    try {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const result = await db('users')
        .where('updated_at', '>=', twentyFourHoursAgo)
        .count('* as count')
        .first();
      return parseInt(result?.count || '0');
    } catch (error) {
      return 0;
    }
  }

  private async getStoreReliabilityStats(): Promise<any> {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const stats = await db('store_reliability_metrics')
        .select(
          'chain_id',
          'country_code',
          db.raw('SUM(scraping_attempts) as total_attempts'),
          db.raw('SUM(successful_scrapes) as total_successes'),
          db.raw('AVG(avg_response_time_ms) as avg_response_time')
        )
        .where('date', '>=', today)
        .groupBy('chain_id', 'country_code')
        .limit(10);

      return stats.map(stat => ({
        ...stat,
        success_rate: stat.total_attempts > 0 ? 
          (stat.total_successes / stat.total_attempts) * 100 : 0,
      }));
    } catch (error) {
      return [];
    }
  }

  private async getRecentScrapingJobs(): Promise<any> {
    // This would come from your job queue
    return []; // Placeholder
  }

  private async getScrapingSuccessRates(date: string): Promise<any> {
    try {
      const stats = await db('store_reliability_metrics')
        .select(
          'country_code',
          db.raw('SUM(scraping_attempts) as attempts'),
          db.raw('SUM(successful_scrapes) as successes')
        )
        .where('date', date)
        .groupBy('country_code');

      return stats.map(stat => ({
        country: stat.country_code,
        success_rate: stat.attempts > 0 ? (stat.successes / stat.attempts) * 100 : 0,
        total_attempts: stat.attempts,
      }));
    } catch (error) {
      return [];
    }
  }
}
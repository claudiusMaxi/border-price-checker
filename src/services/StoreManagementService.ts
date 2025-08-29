import { db } from '@/config/database';
import { calculateDistance } from '@/utils/distance';

export interface StoreChain {
  id: string;
  name: string;
  brand_code: string;
  logo_url?: string;
  description?: string;
  headquarters_country: string;
  operating_countries: string[];
  store_type: 'physical' | 'online' | 'hybrid';
  category_specialization: string[];
  website_url?: string;
  founded_year?: number;
  price_level: '1' | '2' | '3' | '4' | '5';
  has_api: boolean;
  api_config: Record<string, any>;
  is_active: boolean;
}

export interface StoreLocation {
  id: string;
  chain_id: string;
  store_code?: string;
  name: string;
  country_code: string;
  city: string;
  postal_code?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  opening_hours: Record<string, any>;
  services: string[];
  price_level: '1' | '2' | '3' | '4' | '5';
  online_ordering: boolean;
  pickup_available: boolean;
  delivery_available: boolean;
  delivery_radius_km?: number;
  min_order_amount?: number;
  phone?: string;
  email?: string;
  is_active: boolean;
}

export interface StoreScrapingConfig {
  id: string;
  chain_id: string;
  country_code: string;
  base_url: string;
  search_url_pattern?: string;
  product_selectors: {
    title: string;
    price: string;
    image?: string;
    availability?: string;
    description?: string;
    brand?: string;
  };
  pagination_selector?: string;
  max_pages: number;
  request_delay_ms: number;
  requires_javascript: boolean;
  requires_proxy: boolean;
  auth_required: boolean;
  headers: Record<string, string>;
  cookies: Record<string, string>;
  success_rate: number;
  total_attempts: number;
  last_successful_scrape?: Date;
  is_active: boolean;
}

export class StoreManagementService {
  async getStoreChains(filters: {
    country?: string;
    store_type?: string;
    category?: string;
    has_api?: boolean;
    active_only?: boolean;
  } = {}): Promise<StoreChain[]> {
    let query = db('store_chains').select('*');

    if (filters.active_only !== false) {
      query = query.where('is_active', true);
    }

    if (filters.country) {
      query = query.whereRaw(
        'JSON_EXTRACT(operating_countries, "$") LIKE ?',
        [`%"${filters.country}"%`]
      );
    }

    if (filters.store_type) {
      query = query.where('store_type', filters.store_type);
    }

    if (filters.category) {
      query = query.whereRaw(
        'JSON_EXTRACT(category_specialization, "$") LIKE ?',
        [`%"${filters.category}"%`]
      );
    }

    if (filters.has_api !== undefined) {
      query = query.where('has_api', filters.has_api);
    }

    const chains = await query.orderBy('name');

    return chains.map(chain => ({
      ...chain,
      operating_countries: JSON.parse(chain.operating_countries || '[]'),
      category_specialization: JSON.parse(chain.category_specialization || '[]'),
      api_config: JSON.parse(chain.api_config || '{}'),
    }));
  }

  async getStoreLocations(filters: {
    chain_id?: string;
    country_code?: string;
    city?: string;
    near_coordinates?: { lat: number; lng: number; radius_km?: number };
    services?: string[];
    active_only?: boolean;
  } = {}): Promise<StoreLocation[]> {
    let query = db('store_locations').select('*');

    if (filters.active_only !== false) {
      query = query.where('is_active', true);
    }

    if (filters.chain_id) {
      query = query.where('chain_id', filters.chain_id);
    }

    if (filters.country_code) {
      query = query.where('country_code', filters.country_code);
    }

    if (filters.city) {
      query = query.where('city', 'ilike', `%${filters.city}%`);
    }

    if (filters.services && filters.services.length > 0) {
      for (const service of filters.services) {
        query = query.whereRaw(
          'JSON_EXTRACT(services, "$") LIKE ?',
          [`%"${service}"%`]
        );
      }
    }

    let locations = await query.orderBy('city').orderBy('name');

    locations = locations.map(location => ({
      ...location,
      opening_hours: JSON.parse(location.opening_hours || '{}'),
      services: JSON.parse(location.services || '[]'),
    }));

    if (filters.near_coordinates) {
      const { lat, lng, radius_km = 50 } = filters.near_coordinates;
      locations = locations
        .filter(location => 
          location.latitude && location.longitude &&
          calculateDistance(lat, lng, location.latitude, location.longitude) <= radius_km
        )
        .map(location => ({
          ...location,
          distance_km: location.latitude && location.longitude ? 
            calculateDistance(lat, lng, location.latitude, location.longitude) : undefined
        }))
        .sort((a, b) => (a.distance_km || 0) - (b.distance_km || 0));
    }

    return locations;
  }

  async getScrapingConfigs(filters: {
    chain_id?: string;
    country_code?: string;
    active_only?: boolean;
    success_rate_min?: number;
  } = {}): Promise<StoreScrapingConfig[]> {
    let query = db('store_scraping_configs').select('*');

    if (filters.active_only !== false) {
      query = query.where('is_active', true);
    }

    if (filters.chain_id) {
      query = query.where('chain_id', filters.chain_id);
    }

    if (filters.country_code) {
      query = query.where('country_code', filters.country_code);
    }

    if (filters.success_rate_min) {
      query = query.where('success_rate', '>=', filters.success_rate_min);
    }

    const configs = await query.orderBy('success_rate', 'desc');

    return configs.map(config => ({
      ...config,
      product_selectors: JSON.parse(config.product_selectors || '{}'),
      headers: JSON.parse(config.headers || '{}'),
      cookies: JSON.parse(config.cookies || '{}'),
    }));
  }

  async updateScrapingMetrics(
    configId: string,
    metrics: {
      success: boolean;
      products_found?: number;
      response_time_ms?: number;
      error_message?: string;
    }
  ): Promise<void> {
    const config = await db('store_scraping_configs').where('id', configId).first();
    if (!config) return;

    const newTotalAttempts = config.total_attempts + 1;
    const successfulScrapes = metrics.success ? 
      (config.total_attempts - config.total_attempts + newTotalAttempts) : 
      (config.total_attempts - config.total_attempts);
    
    const newSuccessRate = newTotalAttempts > 0 ? 
      (successfulScrapes / newTotalAttempts) * 100 : 0;

    const updateData: any = {
      total_attempts: newTotalAttempts,
      success_rate: newSuccessRate,
      updated_at: new Date(),
    };

    if (metrics.success) {
      updateData.last_successful_scrape = new Date();
    }

    await db('store_scraping_configs')
      .where('id', configId)
      .update(updateData);

    const today = new Date().toISOString().split('T')[0];
    await this.updateDailyMetrics(config.chain_id, config.country_code, today, {
      scraping_attempt: true,
      successful_scrape: metrics.success,
      products_found: metrics.products_found || 0,
      response_time_ms: metrics.response_time_ms,
    });
  }

  private async updateDailyMetrics(
    chainId: string,
    countryCode: string,
    date: string,
    metrics: {
      scraping_attempt?: boolean;
      successful_scrape?: boolean;
      products_found?: number;
      response_time_ms?: number;
      captcha_encounter?: boolean;
      blocked_request?: boolean;
    }
  ): Promise<void> {
    const existing = await db('store_reliability_metrics')
      .where({ chain_id: chainId, country_code: countryCode, date })
      .first();

    if (existing) {
      const updates: any = {};
      
      if (metrics.scraping_attempt) {
        updates.scraping_attempts = existing.scraping_attempts + 1;
      }
      
      if (metrics.successful_scrape) {
        updates.successful_scrapes = existing.successful_scrapes + 1;
      }
      
      if (metrics.products_found) {
        updates.products_found = existing.products_found + metrics.products_found;
      }
      
      if (metrics.response_time_ms) {
        const totalResponseTime = (existing.avg_response_time_ms || 0) * existing.scraping_attempts;
        updates.avg_response_time_ms = (totalResponseTime + metrics.response_time_ms) / (existing.scraping_attempts + 1);
      }
      
      if (metrics.captcha_encounter) {
        updates.captcha_encounters = existing.captcha_encounters + 1;
      }
      
      if (metrics.blocked_request) {
        updates.blocked_requests = existing.blocked_requests + 1;
      }

      await db('store_reliability_metrics')
        .where({ chain_id: chainId, country_code: countryCode, date })
        .update(updates);
    } else {
      await db('store_reliability_metrics').insert({
        chain_id: chainId,
        country_code: countryCode,
        date,
        scraping_attempts: metrics.scraping_attempt ? 1 : 0,
        successful_scrapes: metrics.successful_scrape ? 1 : 0,
        products_found: metrics.products_found || 0,
        avg_response_time_ms: metrics.response_time_ms || 0,
        captcha_encounters: metrics.captcha_encounter ? 1 : 0,
        blocked_requests: metrics.blocked_request ? 1 : 0,
        data_quality_score: 85.0,
      });
    }
  }

  async addStoreChain(chainData: Partial<StoreChain>): Promise<string> {
    const [chain] = await db('store_chains')
      .insert({
        ...chainData,
        operating_countries: JSON.stringify(chainData.operating_countries || []),
        category_specialization: JSON.stringify(chainData.category_specialization || []),
        api_config: JSON.stringify(chainData.api_config || {}),
      })
      .returning('id');
    
    return chain.id;
  }

  async addStoreLocation(locationData: Partial<StoreLocation>): Promise<string> {
    const [location] = await db('store_locations')
      .insert({
        ...locationData,
        opening_hours: JSON.stringify(locationData.opening_hours || {}),
        services: JSON.stringify(locationData.services || []),
      })
      .returning('id');
    
    return location.id;
  }

  async addScrapingConfig(configData: Partial<StoreScrapingConfig>): Promise<string> {
    const [config] = await db('store_scraping_configs')
      .insert({
        ...configData,
        product_selectors: JSON.stringify(configData.product_selectors || {}),
        headers: JSON.stringify(configData.headers || {}),
        cookies: JSON.stringify(configData.cookies || {}),
      })
      .returning('id');
    
    return config.id;
  }

  async getStoreReliabilityReport(
    chainId?: string,
    countryCode?: string,
    days: number = 30
  ) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    let query = db('store_reliability_metrics')
      .select(
        'chain_id',
        'country_code', 
        db.raw('SUM(scraping_attempts) as total_attempts'),
        db.raw('SUM(successful_scrapes) as total_successes'),
        db.raw('AVG(avg_response_time_ms) as avg_response_time'),
        db.raw('SUM(captcha_encounters) as total_captchas'),
        db.raw('SUM(blocked_requests) as total_blocks'),
        db.raw('AVG(data_quality_score) as avg_quality_score')
      )
      .where('date', '>=', cutoffDate.toISOString().split('T')[0])
      .groupBy('chain_id', 'country_code');

    if (chainId) {
      query = query.where('chain_id', chainId);
    }

    if (countryCode) {
      query = query.where('country_code', countryCode);
    }

    const metrics = await query;

    return metrics.map(metric => ({
      ...metric,
      success_rate: metric.total_attempts > 0 ? 
        (metric.total_successes / metric.total_attempts) * 100 : 0,
      reliability_score: this.calculateReliabilityScore({
        success_rate: metric.total_attempts > 0 ? 
          (metric.total_successes / metric.total_attempts) * 100 : 0,
        avg_response_time: metric.avg_response_time,
        captcha_rate: metric.total_attempts > 0 ? 
          (metric.total_captchas / metric.total_attempts) * 100 : 0,
        block_rate: metric.total_attempts > 0 ? 
          (metric.total_blocks / metric.total_attempts) * 100 : 0,
        data_quality: metric.avg_quality_score,
      }),
    }));
  }

  private calculateReliabilityScore(metrics: {
    success_rate: number;
    avg_response_time: number;
    captcha_rate: number;
    block_rate: number;
    data_quality: number;
  }): number {
    const weights = {
      success_rate: 0.4,
      response_time: 0.2,
      captcha_rate: 0.15,
      block_rate: 0.15,
      data_quality: 0.1,
    };

    const responseTimeScore = Math.max(0, 100 - (metrics.avg_response_time / 100));
    const captchaScore = Math.max(0, 100 - metrics.captcha_rate * 2);
    const blockScore = Math.max(0, 100 - metrics.block_rate * 3);

    return (
      metrics.success_rate * weights.success_rate +
      responseTimeScore * weights.response_time +
      captchaScore * weights.captcha_rate +
      blockScore * weights.block_rate +
      metrics.data_quality * weights.data_quality
    );
  }

  async findNearbyStores(
    latitude: number,
    longitude: number,
    radiusKm: number = 50,
    chainIds?: string[]
  ): Promise<Array<StoreLocation & { distance_km: number }>> {
    let query = db('store_locations')
      .select('*')
      .whereNotNull('latitude')
      .whereNotNull('longitude')
      .where('is_active', true);

    if (chainIds && chainIds.length > 0) {
      query = query.whereIn('chain_id', chainIds);
    }

    const locations = await query;

    return locations
      .map(location => ({
        ...location,
        distance_km: calculateDistance(latitude, longitude, location.latitude, location.longitude),
        opening_hours: JSON.parse(location.opening_hours || '{}'),
        services: JSON.parse(location.services || '[]'),
      }))
      .filter(location => location.distance_km <= radiusKm)
      .sort((a, b) => a.distance_km - b.distance_km);
  }
}
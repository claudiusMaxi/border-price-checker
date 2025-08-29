import { db } from '@/config/database';
import { Store } from '@/types';

export interface AffiliateLink {
  url: string;
  partner_id?: string;
  tracking_id?: string;
}

export interface AffiliateConfig {
  program_name: string;
  partner_id: string;
  secret_key?: string;
  commission_rate: number;
  cookie_duration: number;
  base_url: string;
  link_format: string;
}

export class AffiliateService {
  private affiliateConfigs: Map<string, AffiliateConfig> = new Map();

  constructor() {
    this.initAffiliateConfigs();
  }

  private initAffiliateConfigs(): void {
    this.affiliateConfigs.set('amazon', {
      program_name: 'Amazon Associates',
      partner_id: process.env.AMAZON_ASSOCIATE_ID || 'borderprices-21',
      commission_rate: 4.0,
      cookie_duration: 24,
      base_url: '',
      link_format: '{original_url}?tag={partner_id}&linkCode=ogi&th=1&psc=1',
    });

    this.affiliateConfigs.set('dm', {
      program_name: 'DM Affiliate',
      partner_id: process.env.DM_PARTNER_ID || 'dm_partner',
      commission_rate: 3.0,
      cookie_duration: 30,
      base_url: 'https://www.awin1.com/cread.php',
      link_format: '{base_url}?awinmid=15828&awinaffid={partner_id}&ued={encoded_url}',
    });

    this.affiliateConfigs.set('zalando', {
      program_name: 'Zalando Partners',
      partner_id: process.env.ZALANDO_PARTNER_ID || 'zalando_partner',
      commission_rate: 5.0,
      cookie_duration: 30,
      base_url: 'https://www.awin1.com/cread.php',
      link_format: '{base_url}?awinmid=1567&awinaffid={partner_id}&ued={encoded_url}',
    });
  }

  generateAffiliateLink(
    originalUrl: string, 
    storeBrand: string,
    countryCode: string = 'DE'
  ): AffiliateLink | null {
    const brandKey = this.getBrandKey(storeBrand, originalUrl);
    const config = this.affiliateConfigs.get(brandKey);
    
    if (!config) {
      return { url: originalUrl };
    }

    try {
      let affiliateUrl = config.link_format;
      
      if (brandKey === 'amazon') {
        const countryTag = this.getAmazonCountryTag(countryCode);
        affiliateUrl = affiliateUrl
          .replace('{original_url}', originalUrl)
          .replace('{partner_id}', countryTag);
      } else {
        const encodedUrl = encodeURIComponent(originalUrl);
        affiliateUrl = affiliateUrl
          .replace('{base_url}', config.base_url)
          .replace('{partner_id}', config.partner_id)
          .replace('{encoded_url}', encodedUrl);
      }

      const trackingId = this.generateTrackingId(storeBrand, countryCode);

      return {
        url: affiliateUrl,
        partner_id: config.partner_id,
        tracking_id: trackingId,
      };
    } catch (error) {
      console.error(`Failed to generate affiliate link for ${storeBrand}:`, error);
      return { url: originalUrl };
    }
  }

  private getBrandKey(storeBrand: string, url: string): string {
    const lowerBrand = storeBrand.toLowerCase();
    const lowerUrl = url.toLowerCase();

    if (lowerUrl.includes('amazon')) return 'amazon';
    if (lowerBrand.includes('dm') || lowerUrl.includes('dm.de') || lowerUrl.includes('dm-drogeriemarkt')) return 'dm';
    if (lowerBrand.includes('zalando') || lowerUrl.includes('zalando')) return 'zalando';
    
    return 'generic';
  }

  private getAmazonCountryTag(countryCode: string): string {
    const tags = {
      DE: process.env.AMAZON_ASSOCIATE_ID_DE || 'borderprices-21',
      AT: process.env.AMAZON_ASSOCIATE_ID_AT || 'borderprices0a-21',
      FR: process.env.AMAZON_ASSOCIATE_ID_FR || 'borderprices0c-21',
      IT: process.env.AMAZON_ASSOCIATE_ID_IT || 'borderprices0d-21',
      ES: process.env.AMAZON_ASSOCIATE_ID_ES || 'borderprices01-21',
      NL: process.env.AMAZON_ASSOCIATE_ID_NL || 'borderprices02-21',
      BE: process.env.AMAZON_ASSOCIATE_ID_BE || 'borderprices03-21',
    };
    
    return tags[countryCode as keyof typeof tags] || tags.DE;
  }

  private generateTrackingId(storeBrand: string, countryCode: string): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    return `bpc_${storeBrand.toLowerCase()}_${countryCode}_${timestamp}_${random}`;
  }

  async trackClick(trackingId: string, userId?: string): Promise<void> {
    try {
      await db('affiliate_clicks').insert({
        tracking_id: trackingId,
        user_id: userId || null,
        clicked_at: new Date(),
        ip_address: null,
        user_agent: null,
      });
    } catch (error) {
      console.error('Failed to track affiliate click:', error);
    }
  }

  async trackConversion(
    trackingId: string,
    orderValue: number,
    currency: string,
    commission: number
  ): Promise<void> {
    try {
      await db('affiliate_conversions').insert({
        tracking_id: trackingId,
        order_value: orderValue,
        currency: currency,
        commission_amount: commission,
        converted_at: new Date(),
      });
    } catch (error) {
      console.error('Failed to track affiliate conversion:', error);
    }
  }

  async updateProductAffiliateLinks(productId: string): Promise<void> {
    try {
      const prices = await db('prices')
        .select('prices.*', 'stores.brand', 'stores.country_code')
        .join('stores', 'prices.store_id', 'stores.id')
        .where('prices.product_id', productId)
        .whereNotNull('prices.product_url')
        .whereIn('prices.id', function() {
          this.select(db.raw('max(id)'))
              .from('prices as p2')
              .where('p2.product_id', productId)
              .groupBy('p2.store_id');
        });

      for (const price of prices) {
        if (!price.product_url) continue;

        const affiliateLink = this.generateAffiliateLink(
          price.product_url,
          price.brand,
          price.country_code
        );

        if (affiliateLink && affiliateLink.url !== price.product_url) {
          await db('prices')
            .where('id', price.id)
            .update({
              affiliate_url: affiliateLink.url,
              affiliate_tracking_id: affiliateLink.tracking_id,
              updated_at: new Date(),
            });
        }
      }
    } catch (error) {
      console.error(`Failed to update affiliate links for product ${productId}:`, error);
    }
  }

  async generateCustomAffiliateLink(
    originalUrl: string,
    campaignName?: string,
    userId?: string
  ): Promise<string> {
    const baseUrl = process.env.BASE_URL || 'https://borderprices.com';
    const linkId = await this.createTrackingLink({
      original_url: originalUrl,
      campaign_name: campaignName,
      user_id: userId,
    });
    
    return `${baseUrl}/go/${linkId}`;
  }

  private async createTrackingLink(data: {
    original_url: string;
    campaign_name?: string;
    user_id?: string;
  }): Promise<string> {
    const linkId = Math.random().toString(36).substr(2, 10);
    
    await db('tracking_links').insert({
      id: linkId,
      original_url: data.original_url,
      campaign_name: data.campaign_name,
      user_id: data.user_id,
      created_at: new Date(),
    });
    
    return linkId;
  }

  async getAffiliateStats(dateFrom?: Date, dateTo?: Date) {
    const query = db('affiliate_clicks')
      .select(
        db.raw('COUNT(*) as total_clicks'),
        db.raw('COUNT(DISTINCT user_id) as unique_users'),
        db.raw('DATE(clicked_at) as date')
      )
      .groupBy(db.raw('DATE(clicked_at)'))
      .orderBy('date', 'desc');

    if (dateFrom) {
      query.where('clicked_at', '>=', dateFrom);
    }
    
    if (dateTo) {
      query.where('clicked_at', '<=', dateTo);
    }

    const clickStats = await query.limit(30);

    const conversionStats = await db('affiliate_conversions')
      .select(
        db.raw('COUNT(*) as total_conversions'),
        db.raw('SUM(order_value) as total_order_value'),
        db.raw('SUM(commission_amount) as total_commission'),
        db.raw('AVG(order_value) as avg_order_value')
      )
      .where('converted_at', '>=', dateFrom || db.raw('NOW() - INTERVAL 30 DAY'))
      .first();

    return {
      clicks: clickStats,
      conversions: conversionStats,
      conversion_rate: conversionStats.total_conversions > 0 ? 
        (conversionStats.total_conversions / clickStats.reduce((sum, day) => sum + day.total_clicks, 0)) * 100 : 0,
    };
  }
}
import { db } from '@/config/database';
import { convertCurrency, getCurrencyByCountry } from '@/utils/currency';
import { calculateDistance, calculateTotalTripCost } from '@/utils/distance';
import { PriceComparison, ProductWithPrices } from '@/types';

interface ComparisonOptions {
  userLatitude?: number;
  userLongitude?: number;
  userCountryCode?: string;
  includeShippingCosts?: boolean;
  includeTravelCosts?: boolean;
  maxDistance?: number;
  targetCurrency?: string;
}

export class PriceComparisonService {
  async compareProductPrices(
    productId: string, 
    options: ComparisonOptions = {}
  ): Promise<PriceComparison | null> {
    const product = await this.getProductWithLatestPrices(productId);
    if (!product || product.prices.length === 0) {
      return null;
    }

    const {
      userLatitude,
      userLongitude,
      userCountryCode = 'DE',
      includeTravelCosts = false,
      maxDistance = 200,
      targetCurrency = getCurrencyByCountry(userCountryCode),
    } = options;

    const enhancedPrices = await this.enhancePricesWithComparison(
      product.prices,
      {
        userLatitude,
        userLongitude,
        includeTravelCosts,
        maxDistance,
        targetCurrency,
      }
    );

    const validPrices = enhancedPrices.filter(price => 
      !maxDistance || !price.distance_km || price.distance_km <= maxDistance
    );

    if (validPrices.length === 0) {
      return null;
    }

    const bestDeal = this.findBestDeal(validPrices, includeTravelCosts);
    const worstDeal = this.findWorstDeal(validPrices, includeTravelCosts);

    const savings = worstDeal && bestDeal ? {
      amount: this.getEffectivePrice(worstDeal, includeTravelCosts) - 
              this.getEffectivePrice(bestDeal, includeTravelCosts),
      percentage: ((this.getEffectivePrice(worstDeal, includeTravelCosts) - 
                   this.getEffectivePrice(bestDeal, includeTravelCosts)) / 
                   this.getEffectivePrice(worstDeal, includeTravelCosts)) * 100,
    } : { amount: 0, percentage: 0 };

    return {
      product,
      prices: validPrices.map(price => ({
        store: price.store,
        price: price,
        distance_km: price.distance_km,
        total_cost_with_travel: price.total_cost_with_travel,
        savings_amount: bestDeal ? 
          this.getEffectivePrice(price, includeTravelCosts) - 
          this.getEffectivePrice(bestDeal, includeTravelCosts) : 0,
        savings_percentage: bestDeal ? 
          ((this.getEffectivePrice(price, includeTravelCosts) - 
            this.getEffectivePrice(bestDeal, includeTravelCosts)) / 
            this.getEffectivePrice(price, includeTravelCosts)) * 100 : 0,
      })),
      best_deal: {
        store: bestDeal.store,
        price: bestDeal,
        savings_amount: savings.amount,
        savings_percentage: savings.percentage,
      },
    };
  }

  private async getProductWithLatestPrices(productId: string): Promise<ProductWithPrices | null> {
    const product = await db('products').where({ id: productId, is_active: true }).first();
    if (!product) return null;

    const prices = await db('prices')
      .select(
        'prices.*',
        'stores.name as store_name',
        'stores.brand as store_brand',
        'stores.country_code',
        'stores.latitude',
        'stores.longitude',
        'stores.is_online_store',
        'stores.website_url'
      )
      .join('stores', 'prices.store_id', 'stores.id')
      .where('prices.product_id', productId)
      .where('stores.is_active', true)
      .whereIn('prices.id', function() {
        this.select(db.raw('max(id)'))
            .from('prices as p2')
            .where('p2.product_id', productId)
            .groupBy('p2.store_id');
      })
      .orderBy('prices.price', 'asc');

    const enhancedPrices = prices.map(row => ({
      ...row,
      store: {
        id: row.store_id,
        name: row.store_name,
        brand: row.store_brand,
        country_code: row.country_code,
        latitude: row.latitude,
        longitude: row.longitude,
        is_online_store: row.is_online_store,
        website_url: row.website_url,
      }
    }));

    return {
      ...product,
      prices: enhancedPrices,
    };
  }

  private async enhancePricesWithComparison(
    prices: any[], 
    options: {
      userLatitude?: number;
      userLongitude?: number;
      includeTravelCosts: boolean;
      maxDistance: number;
      targetCurrency: string;
    }
  ) {
    return await Promise.all(prices.map(async price => {
      let distance_km: number | undefined;
      let total_cost_with_travel: number | undefined;

      if (options.userLatitude && options.userLongitude && 
          price.store.latitude && price.store.longitude) {
        distance_km = calculateDistance(
          options.userLatitude,
          options.userLongitude,
          price.store.latitude,
          price.store.longitude
        );

        if (options.includeTravelCosts) {
          total_cost_with_travel = calculateTotalTripCost(price.price, distance_km);
        }
      }

      const convertedPrice = price.currency !== options.targetCurrency ? 
        await convertCurrency(price.price, price.currency, options.targetCurrency) :
        price.price;

      return {
        ...price,
        price_converted: convertedPrice,
        target_currency: options.targetCurrency,
        distance_km,
        total_cost_with_travel,
      };
    }));
  }

  private findBestDeal(prices: any[], includeTravelCosts: boolean) {
    return prices.reduce((best, current) => {
      const bestPrice = this.getEffectivePrice(best, includeTravelCosts);
      const currentPrice = this.getEffectivePrice(current, includeTravelCosts);
      return currentPrice < bestPrice ? current : best;
    });
  }

  private findWorstDeal(prices: any[], includeTravelCosts: boolean) {
    return prices.reduce((worst, current) => {
      const worstPrice = this.getEffectivePrice(worst, includeTravelCosts);
      const currentPrice = this.getEffectivePrice(current, includeTravelCosts);
      return currentPrice > worstPrice ? current : worst;
    });
  }

  private getEffectivePrice(price: any, includeTravelCosts: boolean): number {
    if (includeTravelCosts && price.total_cost_with_travel !== undefined) {
      return price.total_cost_with_travel;
    }
    return price.price_converted || price.price;
  }

  async getPriceHistory(productId: string, storeId: string, days: number = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    return await db('prices')
      .select('price', 'currency', 'scraped_at', 'is_on_sale')
      .where({
        product_id: productId,
        store_id: storeId,
      })
      .where('scraped_at', '>=', cutoffDate)
      .orderBy('scraped_at', 'asc');
  }

  async getProductsByPriceDrop(
    countryCode: string,
    percentage: number = 20,
    limit: number = 20
  ) {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    return await db('prices')
      .select(
        'products.id',
        'products.name',
        'products.brand',
        'products.images',
        'prices.price as current_price',
        'prices.original_price',
        'prices.currency',
        'prices.is_on_sale',
        'stores.name as store_name',
        'stores.brand as store_brand',
        'stores.country_code'
      )
      .join('products', 'prices.product_id', 'products.id')
      .join('stores', 'prices.store_id', 'stores.id')
      .where('stores.country_code', countryCode)
      .where('prices.is_on_sale', true)
      .whereNotNull('prices.original_price')
      .whereRaw(`
        ((prices.original_price - prices.price) / prices.original_price * 100) >= ?
      `, [percentage])
      .where('prices.scraped_at', '>=', sevenDaysAgo)
      .limit(limit)
      .orderByRaw('((prices.original_price - prices.price) / prices.original_price * 100) DESC');
  }

  async analyzePriceTrends(productId: string, days: number = 30) {
    const history = await db('prices')
      .select(
        'prices.price',
        'prices.currency', 
        'prices.scraped_at',
        'stores.country_code',
        'stores.name as store_name'
      )
      .join('stores', 'prices.store_id', 'stores.id')
      .where('prices.product_id', productId)
      .where('prices.scraped_at', '>=', db.raw('NOW() - INTERVAL ? DAY', [days]))
      .orderBy('prices.scraped_at', 'asc');

    if (history.length < 2) {
      return null;
    }

    const pricesByStore = history.reduce((acc, record) => {
      const key = `${record.store_name}_${record.country_code}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(record);
      return acc;
    }, {} as Record<string, any[]>);

    const trends = Object.entries(pricesByStore).map(([storeKey, prices]) => {
      const latest = prices[prices.length - 1];
      const earliest = prices[0];
      const change = latest.price - earliest.price;
      const changePercentage = (change / earliest.price) * 100;

      return {
        store: storeKey,
        country_code: latest.country_code,
        earliest_price: earliest.price,
        latest_price: latest.price,
        price_change: change,
        price_change_percentage: changePercentage,
        trend: change > 0 ? 'increasing' : change < 0 ? 'decreasing' : 'stable',
        data_points: prices.length,
      };
    });

    return {
      product_id: productId,
      analysis_period_days: days,
      trends,
      overall_trend: this.calculateOverallTrend(trends),
    };
  }

  private calculateOverallTrend(trends: any[]) {
    if (trends.length === 0) return 'unknown';
    
    const avgChange = trends.reduce((sum, trend) => sum + trend.price_change_percentage, 0) / trends.length;
    
    if (avgChange > 5) return 'increasing';
    if (avgChange < -5) return 'decreasing';
    return 'stable';
  }
}
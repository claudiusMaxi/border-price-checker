import { Request, Response } from 'express';
import { PriceComparisonService } from '@/services/PriceComparisonService';

export class ComparisonController {
  private priceComparisonService: PriceComparisonService;

  constructor() {
    this.priceComparisonService = new PriceComparisonService();
  }

  compareProduct = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const {
        user_lat,
        user_lng,
        user_country = 'DE',
        include_travel_costs = false,
        max_distance = 200,
        target_currency,
      } = req.query;

      const comparison = await this.priceComparisonService.compareProductPrices(id, {
        userLatitude: user_lat ? parseFloat(user_lat as string) : undefined,
        userLongitude: user_lng ? parseFloat(user_lng as string) : undefined,
        userCountryCode: user_country as string,
        includeTravelCosts: include_travel_costs === 'true',
        maxDistance: max_distance ? parseInt(max_distance as string) : 200,
        targetCurrency: target_currency as string,
      });

      if (!comparison) {
        res.status(404).json({
          success: false,
          error: 'Product not found or no prices available',
        });
        return;
      }

      res.json({
        success: true,
        data: comparison,
      });
    } catch (error) {
      console.error('Price comparison error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to compare product prices',
      });
    }
  };

  getPriceHistory = async (req: Request, res: Response): Promise<void> => {
    try {
      const { productId, storeId } = req.params;
      const { days = 30 } = req.query;

      const history = await this.priceComparisonService.getPriceHistory(
        productId, 
        storeId, 
        parseInt(days as string)
      );

      res.json({
        success: true,
        data: {
          product_id: productId,
          store_id: storeId,
          period_days: parseInt(days as string),
          history,
        },
      });
    } catch (error) {
      console.error('Price history error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get price history',
      });
    }
  };

  getDeals = async (req: Request, res: Response): Promise<void> => {
    try {
      const { 
        country = 'DE',
        min_discount = 20,
        limit = 20 
      } = req.query;

      const deals = await this.priceComparisonService.getProductsByPriceDrop(
        country as string,
        parseInt(min_discount as string),
        parseInt(limit as string)
      );

      res.json({
        success: true,
        data: {
          country,
          min_discount_percentage: parseInt(min_discount as string),
          deals,
        },
      });
    } catch (error) {
      console.error('Get deals error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get deals',
      });
    }
  };

  analyzeTrends = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { days = 30 } = req.query;

      const analysis = await this.priceComparisonService.analyzePriceTrends(
        id,
        parseInt(days as string)
      );

      if (!analysis) {
        res.status(404).json({
          success: false,
          error: 'Insufficient data for price trend analysis',
        });
        return;
      }

      res.json({
        success: true,
        data: analysis,
      });
    } catch (error) {
      console.error('Price trend analysis error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to analyze price trends',
      });
    }
  };
}
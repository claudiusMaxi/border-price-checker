import { Request, Response } from 'express';
import { ProductModel } from '@/models/Product';
import { SearchFilters } from '@/types';

export class ProductController {
  static async search(req: Request, res: Response): Promise<void> {
    try {
      const filters: SearchFilters = {
        query: req.query.q as string,
        category_id: req.query.category as string,
        country_codes: req.query.countries ? (req.query.countries as string).split(',') : undefined,
        min_price: req.query.min_price ? parseFloat(req.query.min_price as string) : undefined,
        max_price: req.query.max_price ? parseFloat(req.query.max_price as string) : undefined,
        brand: req.query.brand as string,
        in_stock: req.query.in_stock === 'true',
        on_sale: req.query.on_sale === 'true',
        sort_by: req.query.sort as 'price' | 'name' | 'brand' | 'distance',
        sort_order: req.query.order as 'asc' | 'desc',
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
      };

      const products = await ProductModel.search(filters);

      res.json({
        success: true,
        data: products,
        pagination: {
          limit: filters.limit || 20,
          offset: filters.offset || 0,
          total: products.length,
        },
      });
    } catch (error) {
      console.error('Product search error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to search products',
      });
    }
  }

  static async getById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const product = await ProductModel.findById(id);

      if (!product) {
        res.status(404).json({
          success: false,
          error: 'Product not found',
        });
        return;
      }

      const prices = await ProductModel.getLatestPrices(id);

      res.json({
        success: true,
        data: {
          ...product,
          prices,
        },
      });
    } catch (error) {
      console.error('Get product error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get product',
      });
    }
  }

  static async compare(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { countries } = req.query;

      const product = await ProductModel.findById(id);
      if (!product) {
        res.status(404).json({
          success: false,
          error: 'Product not found',
        });
        return;
      }

      const countryCodes = countries ? (countries as string).split(',') : undefined;
      const prices = await ProductModel.getLatestPrices(id, countryCodes);

      if (prices.length === 0) {
        res.json({
          success: true,
          data: {
            product,
            prices: [],
            best_deal: null,
          },
        });
        return;
      }

      const bestDeal = prices.reduce((best, current) => {
        return current.price < best.price ? current : best;
      });

      const comparison = {
        product,
        prices: prices.map(price => ({
          store: price.store,
          price: price,
          savings_amount: price.price !== bestDeal.price ? price.price - bestDeal.price : 0,
          savings_percentage: price.price !== bestDeal.price ? 
            ((price.price - bestDeal.price) / price.price) * 100 : 0,
        })),
        best_deal: {
          store: bestDeal.store,
          price: bestDeal,
          savings_amount: 0,
          savings_percentage: 0,
        },
      };

      res.json({
        success: true,
        data: comparison,
      });
    } catch (error) {
      console.error('Product comparison error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to compare product prices',
      });
    }
  }
}
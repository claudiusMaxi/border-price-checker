import { Request, Response } from 'express';
import { AffiliateService } from '@/services/AffiliateService';
import { db } from '@/config/database';

export class AffiliateController {
  private affiliateService: AffiliateService;

  constructor() {
    this.affiliateService = new AffiliateService();
  }

  redirectAffiliate = async (req: Request, res: Response): Promise<void> => {
    try {
      const { linkId } = req.params;
      
      const trackingLink = await db('tracking_links')
        .where('id', linkId)
        .first();

      if (!trackingLink) {
        res.status(404).json({
          success: false,
          error: 'Link not found',
        });
        return;
      }

      await db('tracking_links')
        .where('id', linkId)
        .increment('clicks', 1);

      await this.affiliateService.trackClick(
        linkId,
        req.user?.id,
      );

      res.redirect(trackingLink.original_url);
    } catch (error) {
      console.error('Affiliate redirect error:', error);
      res.status(500).json({
        success: false,
        error: 'Redirect failed',
      });
    }
  };

  generateLink = async (req: Request, res: Response): Promise<void> => {
    try {
      const { url, campaign } = req.body;
      
      if (!url || !this.isValidUrl(url)) {
        res.status(400).json({
          success: false,
          error: 'Valid URL is required',
        });
        return;
      }

      const customLink = await this.affiliateService.generateCustomAffiliateLink(
        url,
        campaign,
        req.user?.id
      );

      res.json({
        success: true,
        data: {
          original_url: url,
          affiliate_url: customLink,
          campaign: campaign,
        },
      });
    } catch (error) {
      console.error('Generate affiliate link error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate affiliate link',
      });
    }
  };

  getStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const { from, to } = req.query;
      
      const dateFrom = from ? new Date(from as string) : undefined;
      const dateTo = to ? new Date(to as string) : undefined;

      const stats = await this.affiliateService.getAffiliateStats(dateFrom, dateTo);

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      console.error('Get affiliate stats error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get affiliate statistics',
      });
    }
  };

  trackConversion = async (req: Request, res: Response): Promise<void> => {
    try {
      const { 
        tracking_id, 
        order_value, 
        currency = 'EUR',
        commission 
      } = req.body;

      if (!tracking_id || !order_value || !commission) {
        res.status(400).json({
          success: false,
          error: 'Missing required conversion data',
        });
        return;
      }

      await this.affiliateService.trackConversion(
        tracking_id,
        parseFloat(order_value),
        currency,
        parseFloat(commission)
      );

      res.json({
        success: true,
        message: 'Conversion tracked successfully',
      });
    } catch (error) {
      console.error('Track conversion error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to track conversion',
      });
    }
  };

  updateProductLinks = async (req: Request, res: Response): Promise<void> => {
    try {
      const { productId } = req.params;

      await this.affiliateService.updateProductAffiliateLinks(productId);

      res.json({
        success: true,
        message: 'Affiliate links updated successfully',
      });
    } catch (error) {
      console.error('Update product links error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update affiliate links',
      });
    }
  };

  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }
}
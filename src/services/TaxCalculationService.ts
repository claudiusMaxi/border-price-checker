import { db } from '@/config/database';
import { convertCurrency } from '@/utils/currency';

export interface VATRates {
  standard_rate: number;
  reduced_rate?: number;
  super_reduced_rate?: number;
  zero_rate_items?: string[];
  reduced_rate_items?: string[];
}

export interface TaxCalculation {
  original_price: number;
  vat_rate: number;
  vat_amount: number;
  price_excluding_vat: number;
  price_including_vat: number;
  currency: string;
  country_code: string;
}

export interface ShippingCost {
  cost: number;
  currency: string;
  delivery_time: string;
  method: string;
  restrictions?: string[];
}

export interface ImportDuty {
  duty_rate: number;
  duty_amount: number;
  threshold_amount: number;
  is_applicable: boolean;
  product_category: string;
}

export interface CrossBorderCosts {
  base_price: number;
  vat_origin: TaxCalculation;
  vat_destination: TaxCalculation;
  shipping: ShippingCost;
  import_duty: ImportDuty;
  total_cost: number;
  savings_vs_local: number;
  currency: string;
}

export class TaxCalculationService {
  private vatRatesCache: Map<string, VATRates> = new Map();

  constructor() {
    this.initializeVATRates();
  }

  private async initializeVATRates(): Promise<void> {
    try {
      const countries = await db('european_countries').select('*');
      
      for (const country of countries) {
        this.vatRatesCache.set(country.code, {
          standard_rate: country.vat_rate,
          reduced_rate: this.getReducedVATRate(country.code),
          super_reduced_rate: this.getSuperReducedVATRate(country.code),
          zero_rate_items: this.getZeroRateItems(country.code),
          reduced_rate_items: this.getReducedRateItems(country.code),
        });
      }

      console.log(`✅ Loaded VAT rates for ${countries.length} countries`);
    } catch (error) {
      console.error('❌ Failed to initialize VAT rates:', error);
    }
  }

  private getReducedVATRate(countryCode: string): number | undefined {
    const reducedRates: { [key: string]: number } = {
      'DE': 7.0,   // Germany
      'FR': 5.5,   // France
      'AT': 10.0,  // Austria
      'CH': 2.5,   // Switzerland (special rate)
      'IT': 10.0,  // Italy
      'ES': 10.0,  // Spain
      'NL': 9.0,   // Netherlands
      'BE': 6.0,   // Belgium
      'PL': 8.0,   // Poland
      'CZ': 15.0,  // Czech Republic
      'HU': 18.0,  // Hungary
      'SE': 12.0,  // Sweden
      'DK': 0.0,   // Denmark (no reduced rate)
      'FI': 14.0,  // Finland
      'IE': 13.5,  // Ireland
      'PT': 13.0,  // Portugal
      'GR': 13.0,  // Greece
    };

    return reducedRates[countryCode];
  }

  private getSuperReducedVATRate(countryCode: string): number | undefined {
    const superReducedRates: { [key: string]: number } = {
      'FR': 2.1,   // France (publications, medicines)
      'IT': 5.0,   // Italy (basic necessities)
      'ES': 4.0,   // Spain (basic necessities)
      'LU': 3.0,   // Luxembourg (basic necessities)
    };

    return superReducedRates[countryCode];
  }

  private getZeroRateItems(countryCode: string): string[] {
    // Items that are VAT-free in most EU countries
    const commonZeroRateItems = [
      'prescription_medicines',
      'medical_equipment',
      'books',
      'newspapers',
      'educational_materials',
    ];

    const countrySpecific: { [key: string]: string[] } = {
      'GB': [...commonZeroRateItems, 'food', 'children_clothing'],
      'IE': [...commonZeroRateItems, 'food'],
    };

    return countrySpecific[countryCode] || commonZeroRateItems;
  }

  private getReducedRateItems(countryCode: string): string[] {
    // Items that qualify for reduced VAT rates
    return [
      'food',
      'beverages_non_alcoholic',
      'pharmaceuticals',
      'medical_devices',
      'books',
      'newspapers',
      'cultural_events',
      'public_transport',
      'hotels',
      'restaurants',
      'children_items',
      'energy',
    ];
  }

  async calculateVAT(
    price: number,
    currency: string,
    countryCode: string,
    productCategory: string = 'general',
    includingVAT: boolean = true
  ): Promise<TaxCalculation> {
    const vatRates = this.vatRatesCache.get(countryCode);
    if (!vatRates) {
      throw new Error(`VAT rates not available for country: ${countryCode}`);
    }

    const vatRate = this.getApplicableVATRate(vatRates, productCategory);

    let priceExcludingVAT: number;
    let vatAmount: number;
    let priceIncludingVAT: number;

    if (includingVAT) {
      // Price includes VAT - extract it
      priceIncludingVAT = price;
      priceExcludingVAT = price / (1 + vatRate / 100);
      vatAmount = priceIncludingVAT - priceExcludingVAT;
    } else {
      // Price excludes VAT - add it
      priceExcludingVAT = price;
      vatAmount = price * (vatRate / 100);
      priceIncludingVAT = priceExcludingVAT + vatAmount;
    }

    return {
      original_price: price,
      vat_rate: vatRate,
      vat_amount: Math.round(vatAmount * 100) / 100,
      price_excluding_vat: Math.round(priceExcludingVAT * 100) / 100,
      price_including_vat: Math.round(priceIncludingVAT * 100) / 100,
      currency,
      country_code: countryCode,
    };
  }

  private getApplicableVATRate(vatRates: VATRates, productCategory: string): number {
    // Check for zero-rated items
    if (vatRates.zero_rate_items?.includes(productCategory)) {
      return 0;
    }

    // Check for reduced rate items
    if (vatRates.reduced_rate_items?.includes(productCategory)) {
      return vatRates.reduced_rate || vatRates.standard_rate;
    }

    // Check for super-reduced rate items
    const superReducedCategories = ['food', 'medicines', 'books'];
    if (vatRates.super_reduced_rate && superReducedCategories.includes(productCategory)) {
      return vatRates.super_reduced_rate;
    }

    // Default to standard rate
    return vatRates.standard_rate;
  }

  async calculateShippingCost(
    originCountry: string,
    destinationCountry: string,
    weight: number = 1, // kg
    value: number = 50, // EUR
    expedited: boolean = false
  ): Promise<ShippingCost> {
    // This would typically integrate with shipping APIs
    // For now, we'll use estimated rates

    const isEU = await this.isEUCountry(originCountry) && await this.isEUCountry(destinationCountry);
    const isDomestic = originCountry === destinationCountry;

    let baseCost: number;
    let deliveryTime: string;

    if (isDomestic) {
      baseCost = 4.99;
      deliveryTime = expedited ? '1-2 days' : '2-5 days';
    } else if (isEU) {
      baseCost = 8.99;
      deliveryTime = expedited ? '2-4 days' : '5-10 days';
    } else {
      baseCost = 15.99;
      deliveryTime = expedited ? '3-7 days' : '10-21 days';
    }

    // Weight-based pricing
    if (weight > 2) {
      baseCost += (weight - 2) * 2.50;
    }

    // Value-based insurance
    if (value > 100) {
      baseCost += value * 0.01; // 1% insurance
    }

    // Expedited shipping surcharge
    if (expedited) {
      baseCost *= 1.5;
    }

    const restrictions: string[] = [];
    
    // Add restrictions for certain country pairs
    if (!isEU && (originCountry === 'CH' || destinationCountry === 'CH')) {
      restrictions.push('Customs declaration required');
    }

    return {
      cost: Math.round(baseCost * 100) / 100,
      currency: 'EUR',
      delivery_time: deliveryTime,
      method: expedited ? 'Express' : 'Standard',
      restrictions: restrictions.length > 0 ? restrictions : undefined,
    };
  }

  async calculateImportDuty(
    value: number,
    currency: string,
    productCategory: string,
    originCountry: string,
    destinationCountry: string
  ): Promise<ImportDuty> {
    const isEUOrigin = await this.isEUCountry(originCountry);
    const isEUDestination = await this.isEUCountry(destinationCountry);

    // No duty within EU
    if (isEUOrigin && isEUDestination) {
      return {
        duty_rate: 0,
        duty_amount: 0,
        threshold_amount: 0,
        is_applicable: false,
        product_category: productCategory,
      };
    }

    // Convert value to EUR for calculation
    const valueInEUR = currency === 'EUR' ? value : await convertCurrency(value, currency, 'EUR');

    // EU import thresholds
    const dutyFreeThreshold = 150; // EUR
    const vatThreshold = 22; // EUR

    if (valueInEUR <= dutyFreeThreshold) {
      return {
        duty_rate: 0,
        duty_amount: 0,
        threshold_amount: dutyFreeThreshold,
        is_applicable: false,
        product_category: productCategory,
      };
    }

    // Get duty rate based on product category and origin
    const dutyRate = this.getDutyRate(productCategory, originCountry, destinationCountry);
    const dutyAmount = valueInEUR * (dutyRate / 100);

    return {
      duty_rate: dutyRate,
      duty_amount: Math.round(dutyAmount * 100) / 100,
      threshold_amount: dutyFreeThreshold,
      is_applicable: true,
      product_category: productCategory,
    };
  }

  private getDutyRate(productCategory: string, originCountry: string, destinationCountry: string): number {
    // EU Common Customs Tariff rates (simplified)
    const dutyRates: { [key: string]: number } = {
      'electronics': 4.2,
      'clothing': 8.0,
      'shoes': 8.5,
      'cosmetics': 3.2,
      'books': 0.0,
      'food': 15.0,
      'alcohol': 25.0,
      'tobacco': 50.0,
      'pharmaceuticals': 0.0,
      'automotive_parts': 2.5,
      'jewelry': 4.0,
      'sports_equipment': 4.7,
      'toys': 4.7,
    };

    // Special rates for certain countries (trade agreements)
    if (originCountry === 'CH') {
      // EU-Switzerland trade agreement - reduced rates
      return (dutyRates[productCategory] || 6.0) * 0.5;
    }

    if (originCountry === 'GB') {
      // Post-Brexit rates
      return dutyRates[productCategory] || 6.0;
    }

    return dutyRates[productCategory] || 6.0; // Default rate
  }

  async calculateCrossBorderCosts(
    productPrice: number,
    productCurrency: string,
    productCategory: string,
    weight: number,
    originCountry: string,
    destinationCountry: string,
    expeditedShipping: boolean = false
  ): Promise<CrossBorderCosts> {
    // Convert everything to EUR for consistency
    const basePriceEUR = productCurrency === 'EUR' ? 
      productPrice : 
      await convertCurrency(productPrice, productCurrency, 'EUR');

    // Calculate VAT for both countries
    const vatOrigin = await this.calculateVAT(
      basePriceEUR, 
      'EUR', 
      originCountry, 
      productCategory, 
      true
    );

    const vatDestination = await this.calculateVAT(
      basePriceEUR, 
      'EUR', 
      destinationCountry, 
      productCategory, 
      false
    );

    // Calculate shipping
    const shipping = await this.calculateShippingCost(
      originCountry,
      destinationCountry,
      weight,
      basePriceEUR,
      expeditedShipping
    );

    // Calculate import duty
    const importDuty = await this.calculateImportDuty(
      basePriceEUR,
      'EUR',
      productCategory,
      originCountry,
      destinationCountry
    );

    // Calculate total cost
    const totalCost = basePriceEUR + shipping.cost + importDuty.duty_amount + 
      (vatDestination.vat_amount - vatOrigin.vat_amount);

    // Estimate savings vs local purchase (simplified)
    const estimatedLocalPrice = basePriceEUR * 1.15; // Assume 15% markup for imported goods
    const savingsVsLocal = estimatedLocalPrice - totalCost;

    return {
      base_price: basePriceEUR,
      vat_origin: vatOrigin,
      vat_destination: vatDestination,
      shipping,
      import_duty: importDuty,
      total_cost: Math.round(totalCost * 100) / 100,
      savings_vs_local: Math.round(savingsVsLocal * 100) / 100,
      currency: 'EUR',
    };
  }

  private async isEUCountry(countryCode: string): Promise<boolean> {
    try {
      const country = await db('european_countries')
        .where('code', countryCode)
        .first();
      
      return country?.eu_member || false;
    } catch (error) {
      // Fallback list
      const euCountries = [
        'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 
        'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 
        'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK'
      ];
      
      return euCountries.includes(countryCode);
    }
  }

  async getVATRatesByCountry(): Promise<{ [countryCode: string]: VATRates }> {
    const rates: { [countryCode: string]: VATRates } = {};
    
    for (const [countryCode, vatRates] of this.vatRatesCache.entries()) {
      rates[countryCode] = vatRates;
    }
    
    return rates;
  }

  async updateVATRates(): Promise<void> {
    // This could fetch updated rates from an external API
    console.log('🔄 VAT rates are current (last updated: manual)');
    // In a real implementation, you might fetch from:
    // - European Commission API
    // - Tax authority APIs
    // - Commercial tax services
  }

  getTaxSummaryForCountry(countryCode: string): {
    country: string;
    standard_vat: number;
    reduced_vat?: number;
    is_eu_member: boolean;
    customs_threshold: number;
  } | null {
    const vatRates = this.vatRatesCache.get(countryCode);
    if (!vatRates) return null;

    return {
      country: countryCode,
      standard_vat: vatRates.standard_rate,
      reduced_vat: vatRates.reduced_rate,
      is_eu_member: true, // Most countries in our system are EU
      customs_threshold: 150, // EUR
    };
  }
}

export const taxCalculationService = new TaxCalculationService();
import { db } from '@/config/database';
import { Product } from '@/types';

export interface ProductMatch {
  product1_id: string;
  product2_id: string;
  similarity_score: number;
  match_reasons: string[];
  confidence_level: 'high' | 'medium' | 'low';
  verified: boolean;
}

export interface MatchingCriteria {
  name_similarity: number;
  brand_match: boolean;
  ean_match: boolean;
  spec_similarity: number;
  image_similarity?: number;
  price_similarity?: number;
}

export class ProductMatchingService {
  private similarityThresholds = {
    high: 0.90,
    medium: 0.70,
    low: 0.50,
  };

  async findDuplicateProducts(
    productId?: string,
    limit: number = 100
  ): Promise<ProductMatch[]> {
    let productsToMatch: Product[];

    if (productId) {
      const product = await db('products').where('id', productId).first();
      if (!product) return [];
      productsToMatch = [product];
    } else {
      productsToMatch = await db('products')
        .where('is_active', true)
        .limit(limit)
        .orderBy('created_at', 'desc');
    }

    const matches: ProductMatch[] = [];

    for (const product of productsToMatch) {
      const potentialMatches = await this.findPotentialMatches(product);
      
      for (const candidate of potentialMatches) {
        if (candidate.id === product.id) continue;
        
        const criteria = await this.calculateMatchingCriteria(product, candidate);
        const similarity = this.calculateOverallSimilarity(criteria);
        
        if (similarity >= this.similarityThresholds.low) {
          matches.push({
            product1_id: product.id,
            product2_id: candidate.id,
            similarity_score: similarity,
            match_reasons: this.getMatchReasons(criteria),
            confidence_level: this.getConfidenceLevel(similarity),
            verified: false,
          });
        }
      }
    }

    // Sort by similarity score
    return matches.sort((a, b) => b.similarity_score - a.similarity_score);
  }

  private async findPotentialMatches(product: Product): Promise<Product[]> {
    const candidates: Product[] = [];

    // 1. Exact EAN/UPC matches (highest priority)
    if (product.ean_code || product.upc_code) {
      const exactMatches = await db('products')
        .where(function() {
          if (product.ean_code) this.where('ean_code', product.ean_code);
          if (product.upc_code) this.orWhere('upc_code', product.upc_code);
        })
        .where('is_active', true)
        .whereNot('id', product.id);
      
      candidates.push(...exactMatches);
    }

    // 2. ASIN matches (for Amazon products)
    if (product.asin) {
      const asinMatches = await db('products')
        .where('asin', product.asin)
        .where('is_active', true)
        .whereNot('id', product.id);
      
      candidates.push(...asinMatches);
    }

    // 3. Brand + name similarity matches
    if (product.brand) {
      const brandMatches = await db('products')
        .where('brand', 'ilike', product.brand)
        .where('category_id', product.category_id)
        .where('is_active', true)
        .whereNot('id', product.id)
        .limit(50);
      
      candidates.push(...brandMatches);
    }

    // 4. Name similarity matches using trigram search
    const nameMatches = await db.raw(`
      SELECT * FROM products 
      WHERE similarity(name, ?) > 0.3 
      AND is_active = true 
      AND id != ?
      ORDER BY similarity(name, ?) DESC 
      LIMIT 30
    `, [product.name, product.id, product.name]);

    if (nameMatches.rows) {
      candidates.push(...nameMatches.rows);
    }

    // Remove duplicates
    const uniqueCandidates = candidates.filter((candidate, index, self) => 
      index === self.findIndex(c => c.id === candidate.id)
    );

    return uniqueCandidates.slice(0, 100); // Limit candidates for performance
  }

  private async calculateMatchingCriteria(
    product1: Product, 
    product2: Product
  ): Promise<MatchingCriteria> {
    return {
      name_similarity: this.calculateStringSimilarity(product1.name, product2.name),
      brand_match: this.compareBrands(product1.brand, product2.brand),
      ean_match: this.compareEanCodes(product1.ean_code, product2.ean_code),
      spec_similarity: this.calculateSpecSimilarity(product1, product2),
      price_similarity: await this.calculatePriceSimilarity(product1.id, product2.id),
    };
  }

  private calculateStringSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return 0;
    
    // Normalize strings
    const normalized1 = this.normalizeProductName(str1);
    const normalized2 = this.normalizeProductName(str2);
    
    // Calculate Levenshtein distance
    const distance = this.levenshteinDistance(normalized1, normalized2);
    const maxLength = Math.max(normalized1.length, normalized2.length);
    
    if (maxLength === 0) return 1;
    
    return 1 - (distance / maxLength);
  }

  private normalizeProductName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^\w\s]/g, '') // Remove special characters
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/\b(the|and|or|with|for|in|on|at|to|of|a|an)\b/g, '') // Remove common words
      .trim();
  }

  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1, // deletion
          matrix[j - 1][i] + 1, // insertion
          matrix[j - 1][i - 1] + indicator // substitution
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  private compareBrands(brand1?: string, brand2?: string): boolean {
    if (!brand1 || !brand2) return false;
    
    const normalized1 = brand1.toLowerCase().trim();
    const normalized2 = brand2.toLowerCase().trim();
    
    return normalized1 === normalized2;
  }

  private compareEanCodes(ean1?: string, ean2?: string): boolean {
    if (!ean1 || !ean2) return false;
    return ean1 === ean2;
  }

  private calculateSpecSimilarity(product1: Product, product2: Product): number {
    const specs1 = product1.specifications || {};
    const specs2 = product2.specifications || {};
    
    const keys1 = Object.keys(specs1);
    const keys2 = Object.keys(specs2);
    
    if (keys1.length === 0 && keys2.length === 0) return 0;
    if (keys1.length === 0 || keys2.length === 0) return 0;
    
    let matches = 0;
    let total = 0;
    
    const allKeys = [...new Set([...keys1, ...keys2])];
    
    for (const key of allKeys) {
      total++;
      if (specs1[key] && specs2[key] && specs1[key] === specs2[key]) {
        matches++;
      }
    }
    
    return total > 0 ? matches / total : 0;
  }

  private async calculatePriceSimilarity(productId1: string, productId2: string): Promise<number> {
    try {
      // Get latest prices for both products
      const prices1 = await db('prices')
        .where('product_id', productId1)
        .orderBy('scraped_at', 'desc')
        .limit(5);
        
      const prices2 = await db('prices')
        .where('product_id', productId2)
        .orderBy('scraped_at', 'desc')
        .limit(5);

      if (prices1.length === 0 || prices2.length === 0) return 0;

      const avgPrice1 = prices1.reduce((sum, p) => sum + p.price, 0) / prices1.length;
      const avgPrice2 = prices2.reduce((sum, p) => sum + p.price, 0) / prices2.length;

      const priceDiff = Math.abs(avgPrice1 - avgPrice2);
      const avgPrice = (avgPrice1 + avgPrice2) / 2;

      if (avgPrice === 0) return 0;

      // Prices are similar if within 20% of each other
      const similarity = Math.max(0, 1 - (priceDiff / avgPrice) / 0.2);
      return Math.min(1, similarity);
    } catch (error) {
      console.error('Price similarity calculation error:', error);
      return 0;
    }
  }

  private calculateOverallSimilarity(criteria: MatchingCriteria): number {
    const weights = {
      name_similarity: 0.4,
      brand_match: 0.2,
      ean_match: 0.3, // High weight for exact matches
      spec_similarity: 0.1,
      price_similarity: 0.05,
    };

    let score = 0;
    score += criteria.name_similarity * weights.name_similarity;
    score += (criteria.brand_match ? 1 : 0) * weights.brand_match;
    score += (criteria.ean_match ? 1 : 0) * weights.ean_match;
    score += criteria.spec_similarity * weights.spec_similarity;
    score += (criteria.price_similarity || 0) * weights.price_similarity;

    return Math.min(1, score);
  }

  private getMatchReasons(criteria: MatchingCriteria): string[] {
    const reasons: string[] = [];

    if (criteria.ean_match) {
      reasons.push('Identical EAN/UPC code');
    }
    
    if (criteria.brand_match) {
      reasons.push('Same brand');
    }
    
    if (criteria.name_similarity > 0.8) {
      reasons.push('Very similar product names');
    } else if (criteria.name_similarity > 0.6) {
      reasons.push('Similar product names');
    }
    
    if (criteria.spec_similarity > 0.7) {
      reasons.push('Similar specifications');
    }
    
    if ((criteria.price_similarity || 0) > 0.8) {
      reasons.push('Similar pricing');
    }

    return reasons;
  }

  private getConfidenceLevel(similarity: number): 'high' | 'medium' | 'low' {
    if (similarity >= this.similarityThresholds.high) return 'high';
    if (similarity >= this.similarityThresholds.medium) return 'medium';
    return 'low';
  }

  async saveProductMatch(match: ProductMatch): Promise<void> {
    try {
      await db('product_matches').insert({
        product1_id: match.product1_id,
        product2_id: match.product2_id,
        similarity_score: match.similarity_score,
        match_reasons: JSON.stringify(match.match_reasons),
        confidence_level: match.confidence_level,
        verified: match.verified,
        created_at: new Date(),
      });
    } catch (error) {
      // Handle duplicate key constraint
      if (error.code === '23505') {
        await db('product_matches')
          .where({
            product1_id: match.product1_id,
            product2_id: match.product2_id,
          })
          .update({
            similarity_score: match.similarity_score,
            match_reasons: JSON.stringify(match.match_reasons),
            confidence_level: match.confidence_level,
            updated_at: new Date(),
          });
      } else {
        throw error;
      }
    }
  }

  async verifyProductMatch(
    product1Id: string, 
    product2Id: string, 
    isMatch: boolean
  ): Promise<void> {
    await db('product_matches')
      .where({
        product1_id: product1Id,
        product2_id: product2Id,
      })
      .orWhere({
        product1_id: product2Id,
        product2_id: product1Id,
      })
      .update({
        verified: true,
        is_confirmed_match: isMatch,
        verified_at: new Date(),
      });
  }

  async mergeDuplicateProducts(
    primaryProductId: string, 
    duplicateProductIds: string[]
  ): Promise<void> {
    const trx = await db.transaction();
    
    try {
      // Move all prices to the primary product
      for (const duplicateId of duplicateProductIds) {
        await trx('prices')
          .where('product_id', duplicateId)
          .update('product_id', primaryProductId);
          
        // Move price alerts
        await trx('price_alerts')
          .where('product_id', duplicateId)
          .update('product_id', primaryProductId);
      }

      // Deactivate duplicate products
      await trx('products')
        .whereIn('id', duplicateProductIds)
        .update({
          is_active: false,
          merged_into: primaryProductId,
          updated_at: new Date(),
        });

      // Update product matches
      await trx('product_matches')
        .whereIn('product1_id', duplicateProductIds)
        .orWhereIn('product2_id', duplicateProductIds)
        .update({
          is_confirmed_match: true,
          verified: true,
          verified_at: new Date(),
        });

      await trx.commit();
      console.log(`✅ Merged ${duplicateProductIds.length} duplicate products into ${primaryProductId}`);
    } catch (error) {
      await trx.rollback();
      throw error;
    }
  }

  async getProductMatchesForReview(limit: number = 50): Promise<ProductMatch[]> {
    const matches = await db('product_matches')
      .select('*')
      .where('verified', false)
      .where('confidence_level', 'high')
      .orderBy('similarity_score', 'desc')
      .limit(limit);

    return matches.map(match => ({
      ...match,
      match_reasons: JSON.parse(match.match_reasons || '[]'),
    }));
  }

  async runBatchMatching(batchSize: number = 1000): Promise<void> {
    console.log('🔄 Starting batch product matching...');
    
    let offset = 0;
    let processedCount = 0;
    
    while (true) {
      const products = await db('products')
        .where('is_active', true)
        .whereNull('merged_into')
        .limit(batchSize)
        .offset(offset);

      if (products.length === 0) break;

      console.log(`📦 Processing batch: ${offset + 1} - ${offset + products.length}`);

      for (const product of products) {
        try {
          const matches = await this.findDuplicateProducts(product.id, 50);
          
          for (const match of matches.filter(m => m.confidence_level === 'high')) {
            await this.saveProductMatch(match);
          }
          
          processedCount++;
        } catch (error) {
          console.error(`❌ Error processing product ${product.id}:`, error);
        }
      }

      offset += batchSize;
      
      // Add delay to avoid overwhelming the database
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log(`✅ Batch matching completed. Processed ${processedCount} products`);
  }

  async getMatchingStats(): Promise<{
    total_products: number;
    potential_matches: number;
    verified_matches: number;
    merged_products: number;
    confidence_distribution: { high: number; medium: number; low: number };
  }> {
    const [
      totalProducts,
      potentialMatches,
      verifiedMatches,
      mergedProducts,
      confidenceDistribution
    ] = await Promise.all([
      db('products').where('is_active', true).count('* as count').first(),
      db('product_matches').count('* as count').first(),
      db('product_matches').where('verified', true).count('* as count').first(),
      db('products').whereNotNull('merged_into').count('* as count').first(),
      db('product_matches')
        .select('confidence_level')
        .count('* as count')
        .groupBy('confidence_level')
    ]);

    const distribution = { high: 0, medium: 0, low: 0 };
    confidenceDistribution.forEach((row: any) => {
      distribution[row.confidence_level] = parseInt(row.count);
    });

    return {
      total_products: parseInt(totalProducts.count),
      potential_matches: parseInt(potentialMatches.count),
      verified_matches: parseInt(verifiedMatches.count),
      merged_products: parseInt(mergedProducts.count),
      confidence_distribution: distribution,
    };
  }
}

export const productMatchingService = new ProductMatchingService();
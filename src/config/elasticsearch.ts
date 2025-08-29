import { Client } from '@elastic/elasticsearch';
import { config } from 'dotenv';

config();

const elasticConfig = {
  node: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
  auth: process.env.ELASTICSEARCH_USERNAME && process.env.ELASTICSEARCH_PASSWORD ? {
    username: process.env.ELASTICSEARCH_USERNAME,
    password: process.env.ELASTICSEARCH_PASSWORD,
  } : undefined,
  maxRetries: 5,
  requestTimeout: 60000,
  sniffOnStart: true,
  sniffInterval: 300000, // 5 minutes
};

export const esClient = new Client(elasticConfig);

export const ES_INDICES = {
  PRODUCTS: 'border_price_checker_products',
  PRICES: 'border_price_checker_prices',
  STORES: 'border_price_checker_stores',
  ANALYTICS: 'border_price_checker_analytics',
} as const;

export async function initializeElasticsearch(): Promise<void> {
  try {
    const health = await esClient.cluster.health();
    console.log('✅ Elasticsearch connected:', health.cluster_name);
    
    await createIndices();
    await setupIndexTemplates();
    
    console.log('✅ Elasticsearch initialization completed');
  } catch (error) {
    console.error('❌ Elasticsearch connection failed:', error);
    throw error;
  }
}

async function createIndices(): Promise<void> {
  const indices = [
    {
      index: ES_INDICES.PRODUCTS,
      settings: {
        analysis: {
          analyzer: {
            product_name_analyzer: {
              type: 'custom',
              tokenizer: 'standard',
              filter: [
                'lowercase',
                'asciifolding',
                'product_synonym_filter',
                'product_ngram_filter'
              ]
            },
            search_analyzer: {
              type: 'custom',
              tokenizer: 'standard',
              filter: [
                'lowercase',
                'asciifolding',
                'product_synonym_filter'
              ]
            }
          },
          filter: {
            product_synonym_filter: {
              type: 'synonym',
              synonyms: [
                'phone,mobile,smartphone,cellphone',
                'laptop,notebook,computer',
                'tv,television,monitor',
                'shampoo,hair wash,hair cleaner',
                'coffee,espresso,cappuccino'
              ]
            },
            product_ngram_filter: {
              type: 'edge_ngram',
              min_gram: 2,
              max_gram: 20
            }
          }
        }
      },
      mappings: {
        properties: {
          id: { type: 'keyword' },
          name: { 
            type: 'text',
            analyzer: 'product_name_analyzer',
            search_analyzer: 'search_analyzer',
            fields: {
              raw: { type: 'keyword' },
              suggest: {
                type: 'completion',
                contexts: [
                  {
                    name: 'category',
                    type: 'category'
                  }
                ]
              }
            }
          },
          brand: { 
            type: 'text',
            analyzer: 'product_name_analyzer',
            fields: { raw: { type: 'keyword' } }
          },
          description: { 
            type: 'text',
            analyzer: 'product_name_analyzer' 
          },
          category_id: { type: 'keyword' },
          category_name: { type: 'keyword' },
          ean_code: { type: 'keyword' },
          upc_code: { type: 'keyword' },
          asin: { type: 'keyword' },
          images: { type: 'keyword' },
          specifications: { type: 'object', enabled: false },
          size: { type: 'keyword' },
          color: { type: 'keyword' },
          weight: { type: 'float' },
          manufacturer: { type: 'keyword' },
          is_active: { type: 'boolean' },
          created_at: { type: 'date' },
          updated_at: { type: 'date' }
        }
      }
    },
    {
      index: ES_INDICES.PRICES,
      settings: {
        refresh_interval: '30s',
      },
      mappings: {
        properties: {
          id: { type: 'keyword' },
          product_id: { type: 'keyword' },
          store_id: { type: 'keyword' },
          price: { type: 'scaled_float', scaling_factor: 100 },
          currency: { type: 'keyword' },
          original_price: { type: 'scaled_float', scaling_factor: 100 },
          is_on_sale: { type: 'boolean' },
          discount_percentage: { type: 'float' },
          in_stock: { type: 'boolean' },
          product_url: { type: 'keyword', index: false },
          affiliate_url: { type: 'keyword', index: false },
          scraped_at: { type: 'date' },
          created_at: { type: 'date' },
          
          // Denormalized store data for faster queries
          store_name: { type: 'keyword' },
          store_brand: { type: 'keyword' },
          store_country: { type: 'keyword' },
          store_type: { type: 'keyword' },
          store_location: { type: 'geo_point' },
          
          // Denormalized product data
          product_name: { 
            type: 'text',
            analyzer: 'standard',
            fields: { raw: { type: 'keyword' } }
          },
          product_brand: { type: 'keyword' },
          product_category: { type: 'keyword' }
        }
      }
    },
    {
      index: ES_INDICES.STORES,
      mappings: {
        properties: {
          id: { type: 'keyword' },
          name: { type: 'text', fields: { raw: { type: 'keyword' } } },
          brand: { type: 'keyword' },
          country_code: { type: 'keyword' },
          location: { type: 'geo_point' },
          address: { type: 'text' },
          city: { type: 'keyword' },
          is_online_store: { type: 'boolean' },
          categories: { type: 'keyword' },
          services: { type: 'keyword' },
          opening_hours: { type: 'object', enabled: false },
          is_active: { type: 'boolean' }
        }
      }
    },
    {
      index: ES_INDICES.ANALYTICS,
      settings: {
        refresh_interval: '60s',
        number_of_shards: 1
      },
      mappings: {
        properties: {
          timestamp: { type: 'date' },
          event_type: { type: 'keyword' },
          user_id: { type: 'keyword' },
          session_id: { type: 'keyword' },
          product_id: { type: 'keyword' },
          store_id: { type: 'keyword' },
          search_query: { type: 'text' },
          filters: { type: 'object', enabled: false },
          results_count: { type: 'integer' },
          click_position: { type: 'integer' },
          country_code: { type: 'keyword' },
          user_agent: { type: 'keyword', index: false },
          ip_address: { type: 'ip' }
        }
      }
    }
  ];

  for (const indexConfig of indices) {
    try {
      const exists = await esClient.indices.exists({ index: indexConfig.index });
      
      if (!exists) {
        await esClient.indices.create({
          index: indexConfig.index,
          settings: indexConfig.settings,
          mappings: indexConfig.mappings
        });
        console.log(`✅ Created index: ${indexConfig.index}`);
      } else {
        console.log(`ℹ️ Index already exists: ${indexConfig.index}`);
      }
    } catch (error) {
      console.error(`❌ Failed to create index ${indexConfig.index}:`, error);
    }
  }
}

async function setupIndexTemplates(): Promise<void> {
  const templates = [
    {
      name: 'border_price_checker_logs',
      index_patterns: ['border_price_checker_logs-*'],
      settings: {
        number_of_shards: 1,
        number_of_replicas: 0,
        refresh_interval: '30s'
      },
      mappings: {
        properties: {
          timestamp: { type: 'date' },
          level: { type: 'keyword' },
          message: { type: 'text' },
          service: { type: 'keyword' },
          error: { type: 'object', enabled: false }
        }
      }
    }
  ];

  for (const template of templates) {
    try {
      await esClient.indices.putIndexTemplate({
        name: template.name,
        index_patterns: template.index_patterns,
        template: {
          settings: template.settings,
          mappings: template.mappings
        }
      });
      console.log(`✅ Created index template: ${template.name}`);
    } catch (error) {
      console.error(`❌ Failed to create template ${template.name}:`, error);
    }
  }
}

export default esClient;
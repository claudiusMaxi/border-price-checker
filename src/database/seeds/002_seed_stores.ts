import { Knex } from 'knex';

export async function seed(knex: Knex): Promise<void> {
  await knex('stores').del();

  await knex('stores').insert([
    // Amazon stores
    {
      id: '660e8400-e29b-41d4-a716-446655440001',
      name: 'Amazon Germany',
      brand: 'Amazon',
      country_code: 'DE',
      website_url: 'https://amazon.de',
      affiliate_program: 'amazon_associates',
      scraping_config: JSON.stringify({
        scraper_type: 'amazon',
        enabled: true,
        urls: [],
      }),
      is_online_store: true,
      is_active: true,
    },
    {
      id: '660e8400-e29b-41d4-a716-446655440002',
      name: 'Amazon Austria',
      brand: 'Amazon',
      country_code: 'AT',
      website_url: 'https://amazon.de',
      affiliate_program: 'amazon_associates',
      scraping_config: JSON.stringify({
        scraper_type: 'amazon',
        enabled: true,
        urls: [],
      }),
      is_online_store: true,
      is_active: true,
    },
    {
      id: '660e8400-e29b-41d4-a716-446655440003',
      name: 'Amazon France',
      brand: 'Amazon',
      country_code: 'FR',
      website_url: 'https://amazon.fr',
      affiliate_program: 'amazon_associates',
      scraping_config: JSON.stringify({
        scraper_type: 'amazon',
        enabled: true,
        urls: [],
      }),
      is_online_store: true,
      is_active: true,
    },
    
    // DM stores
    {
      id: '660e8400-e29b-41d4-a716-446655440004',
      name: 'DM Germany',
      brand: 'DM',
      country_code: 'DE',
      website_url: 'https://dm.de',
      affiliate_program: 'dm_affiliate',
      scraping_config: JSON.stringify({
        scraper_type: 'dm',
        enabled: true,
        urls: [],
      }),
      is_online_store: true,
      is_active: true,
    },
    {
      id: '660e8400-e29b-41d4-a716-446655440005',
      name: 'DM Austria',
      brand: 'DM',
      country_code: 'AT',
      website_url: 'https://dm-drogeriemarkt.at',
      affiliate_program: 'dm_affiliate',
      scraping_config: JSON.stringify({
        scraper_type: 'dm',
        enabled: true,
        urls: [],
      }),
      is_online_store: true,
      is_active: true,
    },
    {
      id: '660e8400-e29b-41d4-a716-446655440006',
      name: 'DM Switzerland',
      brand: 'DM',
      country_code: 'CH',
      website_url: 'https://dm.ch',
      affiliate_program: 'dm_affiliate',
      scraping_config: JSON.stringify({
        scraper_type: 'dm',
        enabled: true,
        urls: [],
      }),
      is_online_store: true,
      is_active: true,
    },

    // Physical DM stores (examples)
    {
      id: '660e8400-e29b-41d4-a716-446655440007',
      name: 'DM Konstanz',
      brand: 'DM',
      country_code: 'DE',
      website_url: 'https://dm.de',
      latitude: 47.6633,
      longitude: 9.1753,
      address: 'Hussenstraße 20, 78462 Konstanz',
      city: 'Konstanz',
      postal_code: '78462',
      is_online_store: false,
      is_active: true,
    },
    {
      id: '660e8400-e29b-41d4-a716-446655440008',
      name: 'DM Kreuzlingen',
      brand: 'DM',
      country_code: 'CH',
      website_url: 'https://dm.ch',
      latitude: 47.6500,
      longitude: 9.1833,
      address: 'Hauptstrasse 39, 8280 Kreuzlingen',
      city: 'Kreuzlingen',
      postal_code: '8280',
      is_online_store: false,
      is_active: true,
    },
  ]);
}
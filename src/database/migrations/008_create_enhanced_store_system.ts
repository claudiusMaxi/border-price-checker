import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Store chains table
  await knex.schema.createTable('store_chains', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name').notNullable();
    table.string('brand_code').unique().notNullable();
    table.string('logo_url');
    table.text('description');
    table.string('headquarters_country', 2).notNullable();
    table.json('operating_countries').defaultTo('[]');
    table.enum('store_type', ['physical', 'online', 'hybrid']).notNullable();
    table.json('category_specialization').defaultTo('[]');
    table.string('website_url');
    table.integer('founded_year');
    table.enum('price_level', ['1', '2', '3', '4', '5']).defaultTo('3');
    table.boolean('has_api').defaultTo(false);
    table.json('api_config').defaultTo('{}');
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);
    
    table.index(['brand_code']);
    table.index(['store_type']);
    table.index(['is_active']);
  });

  // Enhanced store locations table
  await knex.schema.createTable('store_locations', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('chain_id').references('id').inTable('store_chains').onDelete('CASCADE').notNullable();
    table.string('store_code');
    table.string('name').notNullable();
    table.string('country_code', 2).notNullable();
    table.string('city').notNullable();
    table.string('postal_code');
    table.text('address');
    table.decimal('latitude', 10, 8);
    table.decimal('longitude', 11, 8);
    table.json('opening_hours').defaultTo('{}');
    table.json('services').defaultTo('[]');
    table.enum('price_level', ['1', '2', '3', '4', '5']).defaultTo('3');
    table.boolean('online_ordering').defaultTo(false);
    table.boolean('pickup_available').defaultTo(false);
    table.boolean('delivery_available').defaultTo(false);
    table.decimal('delivery_radius_km', 5, 2);
    table.decimal('min_order_amount', 8, 2);
    table.string('phone');
    table.string('email');
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);
    
    table.index(['chain_id', 'country_code']);
    table.index(['city', 'country_code']);
    table.index(['latitude', 'longitude']);
    table.index(['is_active']);
    table.unique(['chain_id', 'store_code']);
  });

  // Store scraping configurations
  await knex.schema.createTable('store_scraping_configs', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('chain_id').references('id').inTable('store_chains').onDelete('CASCADE').notNullable();
    table.string('country_code', 2).notNullable();
    table.string('base_url').notNullable();
    table.string('search_url_pattern');
    table.json('product_selectors').notNullable();
    table.string('pagination_selector');
    table.integer('max_pages').defaultTo(10);
    table.integer('request_delay_ms').defaultTo(2000);
    table.boolean('requires_javascript').defaultTo(true);
    table.boolean('requires_proxy').defaultTo(false);
    table.boolean('auth_required').defaultTo(false);
    table.json('headers').defaultTo('{}');
    table.json('cookies').defaultTo('{}');
    table.decimal('success_rate', 5, 2).defaultTo(0);
    table.integer('total_attempts').defaultTo(0);
    table.timestamp('last_successful_scrape');
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);
    
    table.index(['chain_id', 'country_code']);
    table.index(['success_rate']);
    table.index(['is_active']);
    table.unique(['chain_id', 'country_code']);
  });

  // European countries reference
  await knex.schema.createTable('european_countries', (table) => {
    table.string('code', 2).primary();
    table.string('name').notNullable();
    table.string('native_name');
    table.string('currency', 3).notNullable();
    table.string('language', 2).notNullable();
    table.decimal('vat_rate', 5, 2).notNullable();
    table.boolean('eu_member').defaultTo(true);
    table.boolean('eurozone').defaultTo(false);
    table.json('neighboring_countries').defaultTo('[]');
    table.string('timezone');
    table.boolean('is_active').defaultTo(true);
    
    table.index(['eu_member']);
    table.index(['currency']);
  });

  // Store reliability metrics
  await knex.schema.createTable('store_reliability_metrics', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('chain_id').references('id').inTable('store_chains').onDelete('CASCADE').notNullable();
    table.string('country_code', 2).notNullable();
    table.date('date').notNullable();
    table.integer('scraping_attempts').defaultTo(0);
    table.integer('successful_scrapes').defaultTo(0);
    table.integer('products_found').defaultTo(0);
    table.integer('price_updates').defaultTo(0);
    table.decimal('avg_response_time_ms', 8, 2);
    table.integer('captcha_encounters').defaultTo(0);
    table.integer('blocked_requests').defaultTo(0);
    table.decimal('data_quality_score', 5, 2);
    table.timestamps(true, true);
    
    table.index(['chain_id', 'date']);
    table.index(['country_code', 'date']);
    table.unique(['chain_id', 'country_code', 'date']);
  });

  // Update existing stores table to reference chains
  await knex.schema.alterTable('stores', (table) => {
    table.uuid('chain_id').references('id').inTable('store_chains');
    table.uuid('location_id').references('id').inTable('store_locations');
    table.boolean('is_flagship').defaultTo(false);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('stores', (table) => {
    table.dropColumn('chain_id');
    table.dropColumn('location_id');
    table.dropColumn('is_flagship');
  });
  
  await knex.schema.dropTable('store_reliability_metrics');
  await knex.schema.dropTable('european_countries');
  await knex.schema.dropTable('store_scraping_configs');
  await knex.schema.dropTable('store_locations');
  await knex.schema.dropTable('store_chains');
}
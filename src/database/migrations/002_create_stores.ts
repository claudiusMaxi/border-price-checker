import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  return knex.schema.createTable('stores', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name').notNullable();
    table.string('brand').notNullable();
    table.string('country_code', 2).notNullable();
    table.string('website_url');
    table.string('affiliate_program');
    table.json('scraping_config').defaultTo('{}');
    table.decimal('latitude', 10, 8);
    table.decimal('longitude', 11, 8);
    table.string('address');
    table.string('city');
    table.string('postal_code');
    table.boolean('is_online_store').defaultTo(false);
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);
    
    table.index(['brand', 'country_code']);
    table.index(['is_active']);
  });
}

export async function down(knex: Knex): Promise<void> {
  return knex.schema.dropTable('stores');
}
import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  return knex.schema.createTable('prices', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('product_id').references('id').inTable('products').onDelete('CASCADE').notNullable();
    table.uuid('store_id').references('id').inTable('stores').onDelete('CASCADE').notNullable();
    table.decimal('price', 10, 2).notNullable();
    table.string('currency', 3).notNullable();
    table.decimal('original_price', 10, 2);
    table.boolean('is_on_sale').defaultTo(false);
    table.decimal('discount_percentage', 5, 2);
    table.string('product_url');
    table.string('affiliate_url');
    table.boolean('in_stock').defaultTo(true);
    table.string('availability_text');
    table.timestamp('scraped_at').defaultTo(knex.fn.now());
    table.timestamp('price_valid_until');
    table.timestamps(true, true);
    
    table.index(['product_id', 'store_id']);
    table.index(['scraped_at']);
    table.index(['is_on_sale']);
    table.unique(['product_id', 'store_id', 'scraped_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  return knex.schema.dropTable('prices');
}
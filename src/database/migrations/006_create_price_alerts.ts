import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  return knex.schema.createTable('price_alerts', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').references('id').inTable('users').onDelete('CASCADE').notNullable();
    table.uuid('product_id').references('id').inTable('products').onDelete('CASCADE').notNullable();
    table.decimal('target_price', 10, 2).notNullable();
    table.string('currency', 3).notNullable();
    table.json('country_codes').defaultTo('[]');
    table.boolean('is_active').defaultTo(true);
    table.boolean('email_sent').defaultTo(false);
    table.timestamp('triggered_at');
    table.timestamps(true, true);
    
    table.index(['user_id']);
    table.index(['product_id']);
    table.index(['is_active']);
  });
}

export async function down(knex: Knex): Promise<void> {
  return knex.schema.dropTable('price_alerts');
}
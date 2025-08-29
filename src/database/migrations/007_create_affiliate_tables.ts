import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('affiliate_clicks', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('tracking_id').notNullable();
    table.uuid('user_id').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('clicked_at').defaultTo(knex.fn.now());
    table.string('ip_address');
    table.text('user_agent');
    table.string('referrer');
    
    table.index(['tracking_id']);
    table.index(['user_id']);
    table.index(['clicked_at']);
  });

  await knex.schema.createTable('affiliate_conversions', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('tracking_id').notNullable();
    table.decimal('order_value', 10, 2).notNullable();
    table.string('currency', 3).notNullable();
    table.decimal('commission_amount', 10, 2).notNullable();
    table.timestamp('converted_at').defaultTo(knex.fn.now());
    table.json('order_details').defaultTo('{}');
    
    table.index(['tracking_id']);
    table.index(['converted_at']);
  });

  await knex.schema.createTable('tracking_links', (table) => {
    table.string('id').primary();
    table.text('original_url').notNullable();
    table.string('campaign_name');
    table.uuid('user_id').references('id').inTable('users').onDelete('SET NULL');
    table.integer('clicks').defaultTo(0);
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('expires_at');
    
    table.index(['user_id']);
    table.index(['created_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('tracking_links');
  await knex.schema.dropTable('affiliate_conversions');
  await knex.schema.dropTable('affiliate_clicks');
}
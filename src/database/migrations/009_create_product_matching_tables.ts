import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Product matches table
  await knex.schema.createTable('product_matches', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('product1_id').references('id').inTable('products').onDelete('CASCADE').notNullable();
    table.uuid('product2_id').references('id').inTable('products').onDelete('CASCADE').notNullable();
    table.decimal('similarity_score', 5, 3).notNullable();
    table.json('match_reasons').defaultTo('[]');
    table.enum('confidence_level', ['high', 'medium', 'low']).notNullable();
    table.boolean('verified').defaultTo(false);
    table.boolean('is_confirmed_match');
    table.timestamp('verified_at');
    table.timestamps(true, true);
    
    table.index(['product1_id', 'product2_id']);
    table.index(['confidence_level', 'verified']);
    table.index(['similarity_score']);
    table.unique(['product1_id', 'product2_id']);
  });

  // Add merged_into field to products table
  await knex.schema.alterTable('products', (table) => {
    table.uuid('merged_into').references('id').inTable('products').onDelete('SET NULL');
    table.index(['merged_into']);
  });

  // Enable trigram extension for fuzzy text matching
  await knex.raw('CREATE EXTENSION IF NOT EXISTS pg_trgm;');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('products', (table) => {
    table.dropColumn('merged_into');
  });
  
  await knex.schema.dropTable('product_matches');
}
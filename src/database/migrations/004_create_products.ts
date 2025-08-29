import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  return knex.schema.createTable('products', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name').notNullable();
    table.string('brand');
    table.text('description');
    table.string('ean_code');
    table.string('upc_code');
    table.string('asin');
    table.uuid('category_id').references('id').inTable('categories').onDelete('SET NULL');
    table.json('images').defaultTo('[]');
    table.json('specifications').defaultTo('{}');
    table.string('size');
    table.string('color');
    table.decimal('weight', 8, 2);
    table.string('manufacturer');
    table.boolean('is_active').defaultTo(true);
    table.timestamps(true, true);
    
    table.index(['category_id']);
    table.index(['brand']);
    table.index(['ean_code']);
    table.index(['asin']);
    table.index(['is_active']);
  });
}

export async function down(knex: Knex): Promise<void> {
  return knex.schema.dropTable('products');
}
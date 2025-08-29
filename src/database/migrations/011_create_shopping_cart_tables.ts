import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Shopping carts table
  await knex.schema.createTable('shopping_carts', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').references('id').inTable('users').onDelete('CASCADE');
    table.string('session_id'); // For anonymous users
    table.string('name').notNullable();
    table.text('description');
    table.enum('type', ['grocery', 'electronics', 'general', 'wishlist']).defaultTo('grocery');
    table.boolean('is_template').defaultTo(false);
    table.boolean('is_shared').defaultTo(false);
    table.string('share_token').unique();
    table.json('settings').defaultTo('{}'); // Store preferences like auto-refresh, notifications
    table.timestamp('last_price_refresh');
    table.decimal('estimated_total', 10, 2);
    table.string('preferred_currency', 3).defaultTo('EUR');
    table.timestamps(true, true);
    
    table.index(['user_id']);
    table.index(['session_id']);
    table.index(['share_token']);
    table.index(['is_shared']);
    table.index(['type']);
  });

  // Shopping cart items table
  await knex.schema.createTable('shopping_cart_items', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('cart_id').references('id').inTable('shopping_carts').onDelete('CASCADE').notNullable();
    table.uuid('product_id').references('id').inTable('products').onDelete('CASCADE').notNullable();
    table.integer('quantity').notNullable().defaultTo(1);
    table.text('notes'); // User notes like "buy organic version" or "check expiry date"
    table.boolean('is_completed').defaultTo(false); // For marking items as bought
    table.integer('priority').defaultTo(0); // 0=normal, 1=high, -1=low
    table.json('preferred_stores').defaultTo('[]'); // Store IDs user prefers for this item
    table.decimal('price_when_added', 10, 2); // Track price changes
    table.string('currency_when_added', 3);
    table.timestamp('completed_at');
    table.timestamps(true, true);
    
    table.index(['cart_id', 'is_completed']);
    table.index(['product_id']);
    table.index(['priority']);
    table.unique(['cart_id', 'product_id']);
  });

  // Shopping list templates (for recurring shopping)
  await knex.schema.createTable('shopping_list_templates', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('user_id').references('id').inTable('users').onDelete('CASCADE');
    table.string('name').notNullable();
    table.text('description');
    table.enum('frequency', ['weekly', 'biweekly', 'monthly', 'custom']).defaultTo('weekly');
    table.json('items').notNullable(); // Array of {product_id, quantity, notes}
    table.boolean('is_active').defaultTo(true);
    table.timestamp('next_suggested_date');
    table.timestamps(true, true);
    
    table.index(['user_id', 'is_active']);
    table.index(['frequency', 'next_suggested_date']);
  });

  // Shopping sessions (for tracking shopping trips)
  await knex.schema.createTable('shopping_sessions', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('cart_id').references('id').inTable('shopping_carts').onDelete('CASCADE').notNullable();
    table.uuid('user_id').references('id').inTable('users').onDelete('CASCADE');
    table.timestamp('started_at').defaultTo(knex.fn.now());
    table.timestamp('completed_at');
    table.decimal('planned_total', 10, 2);
    table.decimal('actual_total', 10, 2);
    table.decimal('savings_achieved', 10, 2);
    table.json('stores_visited').defaultTo('[]'); // Track which stores were visited
    table.json('items_purchased').defaultTo('[]'); // Track what was actually bought
    table.text('notes');
    table.enum('status', ['planning', 'shopping', 'completed', 'cancelled']).defaultTo('planning');
    
    table.index(['user_id', 'status']);
    table.index(['started_at']);
    table.index(['cart_id']);
  });

  // Price tracking for cart items (to show price history)
  await knex.schema.createTable('cart_item_price_history', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('cart_item_id').references('id').inTable('shopping_cart_items').onDelete('CASCADE').notNullable();
    table.uuid('store_id').references('id').inTable('stores').onDelete('CASCADE').notNullable();
    table.decimal('price', 10, 2).notNullable();
    table.string('currency', 3).notNullable();
    table.boolean('in_stock').defaultTo(true);
    table.timestamp('recorded_at').defaultTo(knex.fn.now());
    
    table.index(['cart_item_id', 'recorded_at']);
    table.index(['store_id', 'recorded_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('cart_item_price_history');
  await knex.schema.dropTable('shopping_sessions');
  await knex.schema.dropTable('shopping_list_templates');
  await knex.schema.dropTable('shopping_cart_items');
  await knex.schema.dropTable('shopping_carts');
}
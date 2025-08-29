import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // System alerts table
  await knex.schema.createTable('system_alerts', (table) => {
    table.string('id').primary();
    table.enum('type', ['error_rate', 'response_time', 'scraping_failure', 'database', 'custom']).notNullable();
    table.enum('severity', ['low', 'medium', 'high', 'critical']).notNullable();
    table.text('message').notNullable();
    table.decimal('metric_value', 10, 3);
    table.decimal('threshold', 10, 3);
    table.timestamp('timestamp').notNullable();
    table.boolean('resolved').defaultTo(false);
    table.timestamp('resolved_at');
    table.string('resolved_by');
    table.text('resolution_notes');
    table.timestamps(true, true);
    
    table.index(['type', 'severity']);
    table.index(['resolved', 'timestamp']);
    table.index(['timestamp']);
  });

  // Performance metrics table
  await knex.schema.createTable('performance_metrics', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('metric_type').notNullable(); // 'system', 'scraping', 'business'
    table.string('metric_name').notNullable();
    table.decimal('value', 15, 3).notNullable();
    table.string('unit'); // 'percent', 'milliseconds', 'count', etc.
    table.json('tags').defaultTo('{}'); // Additional metadata
    table.timestamp('timestamp').defaultTo(knex.fn.now());
    
    table.index(['metric_type', 'metric_name', 'timestamp']);
    table.index(['timestamp']);
  });

  // System health checks table
  await knex.schema.createTable('health_checks', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('service_name').notNullable();
    table.enum('status', ['healthy', 'degraded', 'unhealthy']).notNullable();
    table.integer('response_time_ms');
    table.text('error_message');
    table.json('details').defaultTo('{}');
    table.timestamp('checked_at').defaultTo(knex.fn.now());
    
    table.index(['service_name', 'checked_at']);
    table.index(['status', 'checked_at']);
  });

  // API usage statistics
  await knex.schema.createTable('api_usage_stats', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('endpoint').notNullable();
    table.string('method').notNullable();
    table.integer('status_code').notNullable();
    table.integer('response_time_ms').notNullable();
    table.string('user_agent');
    table.string('ip_address');
    table.uuid('user_id').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('requested_at').defaultTo(knex.fn.now());
    
    table.index(['endpoint', 'method', 'requested_at']);
    table.index(['status_code', 'requested_at']);
    table.index(['user_id', 'requested_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('api_usage_stats');
  await knex.schema.dropTable('health_checks');
  await knex.schema.dropTable('performance_metrics');
  await knex.schema.dropTable('system_alerts');
}
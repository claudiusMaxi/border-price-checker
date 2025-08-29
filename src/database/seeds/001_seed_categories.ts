import { Knex } from 'knex';

export async function seed(knex: Knex): Promise<void> {
  await knex('categories').del();

  await knex('categories').insert([
    {
      id: '550e8400-e29b-41d4-a716-446655440001',
      name: 'Electronics',
      slug: 'electronics',
      description: 'Smartphones, laptops, tablets, and other electronic devices',
      icon: '📱',
      sort_order: 1,
      is_active: true,
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440002',
      name: 'Health & Beauty',
      slug: 'health-beauty',
      description: 'Skincare, makeup, vitamins, and health products',
      icon: '💄',
      sort_order: 2,
      is_active: true,
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440003',
      name: 'Groceries',
      slug: 'groceries',
      description: 'Food, beverages, and household essentials',
      icon: '🛒',
      sort_order: 3,
      is_active: true,
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440004',
      name: 'Fashion',
      slug: 'fashion',
      description: 'Clothing, shoes, and accessories',
      icon: '👗',
      sort_order: 4,
      is_active: true,
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440005',
      name: 'Home & Garden',
      slug: 'home-garden',
      description: 'Furniture, home decor, and gardening supplies',
      icon: '🏠',
      sort_order: 5,
      is_active: true,
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440006',
      name: 'Sports & Outdoor',
      slug: 'sports-outdoor',
      description: 'Sporting goods, fitness equipment, and outdoor gear',
      icon: '⚽',
      sort_order: 6,
      is_active: true,
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440007',
      name: 'Books & Media',
      slug: 'books-media',
      description: 'Books, movies, music, and games',
      icon: '📚',
      sort_order: 7,
      is_active: true,
    },
    {
      id: '550e8400-e29b-41d4-a716-446655440008',
      name: 'Automotive',
      slug: 'automotive',
      description: 'Car parts, accessories, and maintenance products',
      icon: '🚗',
      sort_order: 8,
      is_active: true,
    },
  ]);
}
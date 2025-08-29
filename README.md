# Border Price Checker

A comprehensive cross-border price comparison tool that helps European consumers find the best deals on products across different countries.

## 🌟 Features

### Core Functionality
- **Product Search**: Search for products across multiple European retailers
- **Price Comparison**: Compare prices from different countries and stores
- **Real-time Data**: Automated web scraping for up-to-date pricing
- **Distance Calculation**: Calculate travel costs vs. savings
- **Currency Conversion**: Automatic conversion between European currencies
- **Price Alerts**: Get notified when prices drop below your target

### Supported Countries & Retailers
- **Germany (DE)**: Amazon, DM, MediaMarkt
- **Austria (AT)**: Amazon, DM, MediaMarkt
- **Switzerland (CH)**: DM, local retailers
- **France (FR)**: Amazon, local retailers
- **More coming soon...**

### Monetization
- **Affiliate Links**: Amazon Associates, retailer partnerships
- **Premium Subscriptions**: Advanced features for power users
- **Advertising**: Relevant product promotions
- **Data Insights**: Market research for retailers

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- PostgreSQL 13+
- Redis 6+
- npm or yarn

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/your-username/border-price-checker.git
cd border-price-checker
```

2. **Install backend dependencies**
```bash
npm install
```

3. **Install frontend dependencies**
```bash
cd frontend
npm install
cd ..
```

4. **Set up environment variables**
```bash
cp .env.example .env
# Edit .env with your database and API credentials
```

5. **Set up the database**
```bash
# Create database
createdb border_price_checker

# Run migrations
npm run db:migrate

# Seed initial data
npm run db:seed
```

6. **Start the services**

Backend:
```bash
npm run dev
```

Frontend:
```bash
cd frontend
npm run dev
```

The API will be available at `http://localhost:3000` and the frontend at `http://localhost:3001`.

## 📁 Project Structure

```
border-price-checker/
├── src/
│   ├── controllers/         # API route controllers
│   ├── services/           # Business logic services
│   ├── models/             # Database models
│   ├── middleware/         # Express middleware
│   ├── routes/            # API routes
│   ├── utils/             # Utility functions
│   ├── types/             # TypeScript type definitions
│   ├── config/            # Database and Redis config
│   └── database/          # Migrations and seeds
├── frontend/
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Page components
│   │   ├── services/      # API services
│   │   └── types/         # Frontend types
├── package.json
└── README.md
```

## 🔧 API Endpoints

### Products
- `GET /api/products/search` - Search products
- `GET /api/products/:id` - Get product details
- `GET /api/products/:id/compare` - Compare product prices

### Price Comparison
- `GET /api/compare/products/:id` - Detailed price comparison
- `GET /api/compare/products/:id/trends` - Price trend analysis
- `GET /api/compare/deals` - Current deals and discounts

### Affiliate System
- `GET /api/affiliate/go/:linkId` - Redirect affiliate links
- `POST /api/affiliate/generate` - Generate custom affiliate links

## 🏗️ Development

### Adding New Scrapers
1. Create a new scraper class extending `BaseScraper`
2. Implement `scrapeProduct()` and `searchProducts()` methods
3. Add scraper configuration to `ScrapingService`
4. Test with sample URLs

### Database Changes
```bash
# Create new migration
npx knex migrate:make migration_name

# Run migrations
npm run db:migrate

# Rollback last migration
npx knex migrate:rollback
```

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Run linting
npm run lint
```

## 🚀 Deployment

### Production Environment
1. Set up production database and Redis
2. Configure environment variables
3. Build the application:
```bash
npm run build
cd frontend && npm run build
```
4. Start the production server:
```bash
npm start
```

### Docker Deployment
```bash
# Build and run with Docker Compose
docker-compose up -d
```

## 📊 Monitoring

- **Health Check**: `GET /health`
- **Metrics**: Integration with DataDog/New Relic
- **Logs**: Structured logging with Winston
- **Error Tracking**: Sentry integration

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit changes: `git commit -am 'Add new feature'`
4. Push to branch: `git push origin feature/my-feature`
5. Create a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🛡️ Legal & Compliance

- **Web Scraping**: Respects robots.txt and rate limits
- **GDPR**: Full compliance with data protection regulations
- **Affiliate Disclosure**: Transparent about partnerships
- **Terms of Service**: Clear usage terms and conditions

## 🆘 Support

- **Documentation**: Check the API docs at `/api/docs`
- **Issues**: Report bugs via GitHub Issues
- **Contact**: support@borderprices.com

## 🗺️ Roadmap

- [ ] Mobile app (iOS/Android)
- [ ] More European countries
- [ ] AI-powered recommendations
- [ ] Social features and deal sharing
- [ ] B2B API for enterprises
- [ ] Advanced analytics dashboard
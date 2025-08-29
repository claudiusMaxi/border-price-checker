# Border Price Checker - Local Development Setup

This guide will help you set up the Border Price Checker application locally for development and testing.

## 📋 Prerequisites

### Required Software
- **Node.js** 18+ (LTS recommended)
- **PostgreSQL** 13+
- **Redis** 6+
- **Elasticsearch** 8.x (optional but recommended)
- **Git**

### System Requirements
- **RAM**: 8GB minimum (16GB recommended)
- **Disk Space**: 10GB free space
- **OS**: Windows 10+, macOS 10.15+, or Linux

## 🛠️ Installation Guide

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/border-price-checker.git
cd border-price-checker
```

### 2. Install Dependencies

```bash
# Install backend dependencies
npm install

# Install frontend dependencies
cd frontend
npm install
cd ..
```

### 3. Set Up PostgreSQL

#### Option A: Using Docker (Recommended)
```bash
# Run PostgreSQL with Docker
docker run --name border-price-postgres \
  -e POSTGRES_DB=border_price_checker \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=password \
  -p 5432:5432 \
  -d postgres:15
```

#### Option B: Local Installation
1. Install PostgreSQL from https://postgresql.org/download/
2. Create a database:
```sql
CREATE DATABASE border_price_checker;
CREATE USER border_user WITH ENCRYPTED PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE border_price_checker TO border_user;
```

### 4. Set Up Redis

#### Option A: Using Docker (Recommended)
```bash
# Run Redis with Docker
docker run --name border-price-redis \
  -p 6379:6379 \
  -d redis:7-alpine
```

#### Option B: Local Installation
- **Windows**: Download from https://github.com/tporadowski/redis/releases
- **macOS**: `brew install redis && brew services start redis`
- **Linux**: `sudo apt-get install redis-server` (Ubuntu/Debian)

### 5. Set Up Elasticsearch (Optional)

#### Using Docker
```bash
# Run Elasticsearch with Docker
docker run --name border-price-elasticsearch \
  -e "discovery.type=single-node" \
  -e "xpack.security.enabled=false" \
  -p 9200:9200 \
  -p 9300:9300 \
  -d elasticsearch:8.11.0
```

### 6. Environment Configuration

Create environment files:

```bash
# Copy example environment file
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=border_price_checker
DB_USER=postgres
DB_PASSWORD=password

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

# External APIs (Optional)
EXCHANGE_RATE_API_KEY=your-exchange-rate-api-key
GOOGLE_MAPS_API_KEY=your-google-maps-api-key

# Affiliate Programs (Optional)
AMAZON_ASSOCIATE_ID=your-amazon-associate-id
AMAZON_SECRET_KEY=your-amazon-secret-key

# Email Configuration (Optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password

# Scraping Configuration
PROXY_LIST=
USER_AGENTS=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36
SCRAPING_DELAY_MS=2000
CONCURRENT_SCRAPERS=2

# CAPTCHA Solving (Optional)
TWOCAPTCHA_API_KEY=disabled

# Elasticsearch Configuration
ELASTICSEARCH_URL=http://localhost:9200
```

### 7. Database Setup

Run database migrations and seed data:

```bash
# Run migrations
npm run db:migrate

# Seed initial data
npm run db:seed
```

## 🚀 Running the Application

### 1. Start All Services

#### Using Docker Compose (Recommended)
```bash
# Create docker-compose.yml for services
docker-compose up -d postgres redis elasticsearch
```

#### Manual Start
Start each service individually:
- PostgreSQL: `sudo service postgresql start` (Linux) or use app (Windows/macOS)
- Redis: `redis-server` or service
- Elasticsearch: Start via service or Docker

### 2. Start the Backend Server

```bash
# Development mode with hot reload
npm run dev

# Or production build
npm run build
npm start
```

The API server will start at: http://localhost:3000

### 3. Start the Frontend Development Server

```bash
cd frontend
npm run dev
```

The frontend will start at: http://localhost:3001

### 4. Verify Installation

Open your browser and visit:
- **Frontend**: http://localhost:3001
- **API Health**: http://localhost:3000/health
- **API Documentation**: http://localhost:3000

## 🧪 Testing the Setup

### 1. Health Check
```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "services": {
    "database": "connected",
    "redis": "connected"
  }
}
```

### 2. Test Product Search
```bash
curl "http://localhost:3000/api/products/search?q=iPhone&countries=DE,AT"
```

### 3. Test Frontend
1. Open http://localhost:3001
2. Try searching for "iPhone" or "Shampoo"
3. Check if results appear

## 🔧 Development Commands

### Backend Commands
```bash
# Development with hot reload
npm run dev

# Build for production
npm run build

# Run tests
npm test

# Lint code
npm run lint

# Database operations
npm run db:migrate       # Run migrations
npm run db:seed         # Seed data
npm run db:rollback     # Rollback last migration
```

### Frontend Commands
```bash
cd frontend

# Development server
npm run dev

# Build for production
npm run build

# Lint code
npm run lint
```

## 📊 Optional: Set Up Monitoring

### 1. Initialize Elasticsearch Indexes
```bash
# This will create indexes for products, prices, and analytics
node -e "require('./src/config/elasticsearch').initializeElasticsearch()"
```

### 2. Create Database Indexes
```bash
# This will create performance indexes
node -e "require('./src/config/database-optimized').dbOptimizer.createIndexes()"
```

## 🐛 Troubleshooting

### Common Issues

#### 1. Database Connection Error
```
Error: connect ECONNREFUSED 127.0.0.1:5432
```
**Solution**: Ensure PostgreSQL is running and credentials are correct

#### 2. Redis Connection Error
```
Error: Redis connection failed
```
**Solution**: Start Redis server or check if port 6379 is available

#### 3. Port Already in Use
```
Error: listen EADDRINUSE :::3000
```
**Solution**: Kill process using port or change PORT in .env

#### 4. Module Not Found Errors
**Solution**: Run `npm install` in both root and frontend directories

#### 5. Permission Errors (Linux/macOS)
**Solution**: Use `sudo` for service commands or fix file permissions

### Debug Mode

Enable detailed logging:
```bash
NODE_ENV=development DEBUG=* npm run dev
```

### Check Service Status

```bash
# Check if services are running
docker ps                    # If using Docker
sudo service postgresql status  # PostgreSQL status
redis-cli ping              # Redis status
curl http://localhost:9200  # Elasticsearch status
```

## 🔑 API Keys Setup (Optional)

For full functionality, you may want to set up these optional services:

### 1. Exchange Rate API
- Sign up at https://exchangerate-api.com/
- Add API key to `EXCHANGE_RATE_API_KEY`

### 2. 2captcha Service (For Scraping)
- Sign up at https://2captcha.com/
- Add API key to `TWOCAPTCHA_API_KEY`

### 3. Amazon Associates
- Apply for Amazon Associates program
- Add associate IDs to environment variables

### 4. Proxy Services (For Production Scraping)
- Sign up with proxy providers like BrightData or Oxylabs
- Add proxy list to `PROXY_LIST`

## 📖 API Documentation

Once the server is running, you can access:
- **Swagger UI**: http://localhost:3000/api/docs (if implemented)
- **Health Endpoint**: http://localhost:3000/health
- **Product Search**: http://localhost:3000/api/products/search
- **Price Comparison**: http://localhost:3000/api/compare/products/:id

## 🏗️ Development Workflow

### 1. Making Changes
1. Make code changes
2. Server auto-reloads (backend) or hot-reloads (frontend)
3. Test your changes
4. Run linting: `npm run lint`
5. Commit changes

### 2. Database Changes
1. Create migration: `npx knex migrate:make migration_name`
2. Edit migration file
3. Run migration: `npm run db:migrate`
4. Test changes

### 3. Adding New Features
1. Create feature branch
2. Implement feature
3. Add tests
4. Update documentation
5. Create pull request

## 🚢 Production Deployment

For production deployment, see:
- `DEPLOYMENT.md` - Production deployment guide
- `DOCKER.md` - Docker deployment instructions
- `MONITORING.md` - Production monitoring setup

## 🆘 Getting Help

- **Documentation**: Check other .md files in this repository
- **Issues**: Create GitHub issue for bugs
- **Discussions**: Use GitHub Discussions for questions
- **Email**: support@borderprices.com

## 📝 Quick Start Checklist

- [ ] Node.js 18+ installed
- [ ] PostgreSQL running on port 5432
- [ ] Redis running on port 6379
- [ ] Dependencies installed (`npm install`)
- [ ] Environment file configured (`.env`)
- [ ] Database migrated and seeded
- [ ] Backend server running (port 3000)
- [ ] Frontend server running (port 3001)
- [ ] Health check passes
- [ ] Test search works

Once all items are checked, you're ready to develop! 🎉
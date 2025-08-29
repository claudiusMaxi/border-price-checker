# 🚀 Quick Start Guide - Border Price Checker

Get up and running in **5 minutes** with Docker, or **15 minutes** with manual setup.

## ⚡ Option 1: Docker Quick Start (Recommended)

### Prerequisites
- Docker and Docker Compose installed
- 8GB RAM available
- 5GB free disk space

### 1. Clone and Start
```bash
git clone https://github.com/your-username/border-price-checker.git
cd border-price-checker

# Start core services (database, redis, elasticsearch)
docker-compose up -d postgres redis elasticsearch

# Wait for services to be healthy (about 2 minutes)
docker-compose logs -f postgres redis elasticsearch
```

### 2. Set Up Environment
```bash
# Copy environment file
cp .env.example .env

# The default settings work for Docker setup
# Edit .env only if you need custom configuration
```

### 3. Initialize Database
```bash
# Install dependencies and run migrations
npm install
npm run db:migrate
npm run db:seed
```

### 4. Start the Application
```bash
# Start backend
npm run dev

# In another terminal, start frontend
cd frontend
npm install
npm run dev
```

### 🎉 You're Ready!
- **Frontend**: http://localhost:3001
- **API**: http://localhost:3000
- **Health Check**: http://localhost:3000/health

---

## 🛠️ Option 2: Manual Setup

### Prerequisites
```bash
# Check if you have required software
node --version    # Should be 18+
psql --version    # Should be 13+
redis-cli --version # Should be 6+
```

### 1. Install Dependencies
```bash
git clone https://github.com/your-username/border-price-checker.git
cd border-price-checker
npm install
cd frontend && npm install && cd ..
```

### 2. Start Services
```bash
# Start PostgreSQL (method varies by OS)
sudo service postgresql start  # Linux
brew services start postgresql # macOS
# Or use your PostgreSQL app on Windows/macOS

# Start Redis
redis-server  # Or: brew services start redis

# Start Elasticsearch (optional but recommended)
# Download from https://www.elastic.co/downloads/elasticsearch
# Or use Docker: docker run -p 9200:9200 -e "discovery.type=single-node" elasticsearch:8.11.0
```

### 3. Create Database
```bash
# Connect to PostgreSQL
psql -U postgres

# Create database and user
CREATE DATABASE border_price_checker;
CREATE USER border_user WITH ENCRYPTED PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE border_price_checker TO border_user;
\q
```

### 4. Configure Environment
```bash
cp .env.example .env
# Edit .env with your database credentials
```

### 5. Initialize and Start
```bash
npm run db:migrate
npm run db:seed
npm run dev
```

### 6. Start Frontend
```bash
cd frontend
npm run dev
```

---

## ✅ Verification Steps

### 1. Check Health
```bash
curl http://localhost:3000/health
```
Expected: `{"status":"healthy",...}`

### 2. Test Search
```bash
curl "http://localhost:3000/api/products/search?q=test"
```
Expected: `{"success":true,"data":[],...}`

### 3. Open Frontend
Visit http://localhost:3001 and try searching for "iPhone"

---

## 🐛 Quick Troubleshooting

### Port Already in Use
```bash
# Find and kill process using port 3000
lsof -ti:3000 | xargs kill -9

# Or change port in .env
PORT=3001
```

### Database Connection Failed
```bash
# Check if PostgreSQL is running
sudo service postgresql status

# Check connection manually
psql -h localhost -U postgres -d border_price_checker
```

### Redis Connection Failed
```bash
# Test Redis connection
redis-cli ping
# Should return: PONG
```

### Frontend Not Loading
- Check if backend is running on port 3000
- Verify API proxy in `frontend/vite.config.ts`
- Clear browser cache

---

## 🔧 Development Commands

```bash
# Backend
npm run dev          # Start with hot reload
npm run build        # Build for production
npm run lint         # Check code style
npm test             # Run tests

# Frontend
cd frontend
npm run dev          # Start development server
npm run build        # Build for production
npm run preview      # Preview built app

# Database
npm run db:migrate   # Run migrations
npm run db:seed      # Seed data
npm run db:rollback  # Undo last migration
```

---

## 📊 Optional: Enable Full Features

### Add API Keys for Enhanced Functionality

Edit your `.env` file:

```env
# Exchange rate conversion
EXCHANGE_RATE_API_KEY=your_key_from_exchangerate-api.com

# CAPTCHA solving (for advanced scraping)
TWOCAPTCHA_API_KEY=your_key_from_2captcha.com

# Amazon affiliate program
AMAZON_ASSOCIATE_ID=your_amazon_associate_id

# Proxy service (for production scraping)
PROXY_LIST=proxy1:port:user:pass,proxy2:port:user:pass
```

### Initialize Search Engine
```bash
# Create Elasticsearch indexes (if using Elasticsearch)
node -e "require('./src/config/elasticsearch').initializeElasticsearch()"
```

---

## 🚢 Next Steps

1. **Read the docs**: Check `SETUP.md` for detailed configuration
2. **Explore the API**: Visit http://localhost:3000 for API documentation
3. **Customize**: Modify scraping targets in `src/database/seeds/`
4. **Deploy**: See `DEPLOYMENT.md` for production setup

---

## 🆘 Need Help?

- **Full Setup Guide**: See `SETUP.md`
- **API Documentation**: http://localhost:3000 (when running)
- **Issues**: Create a GitHub issue
- **Email**: support@borderprices.com

---

**🎯 Goal**: Compare prices across European borders and save money!

**Example Search**: "iPhone 15" → See prices in Germany, Austria, Switzerland
**Example Savings**: €50-200 on electronics by shopping across borders
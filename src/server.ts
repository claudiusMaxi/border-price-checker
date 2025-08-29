import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { config } from 'dotenv';
import { db } from '@/config/database';
import { redisClient } from '@/config/redis';

import productRoutes from '@/routes/products';
import comparisonRoutes from '@/routes/comparison';
import affiliateRoutes from '@/routes/affiliate';
import dashboardRoutes from '@/routes/dashboard';
import shoppingCartRoutes from '@/routes/shoppingCart';

config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://borderprices.com', 'https://www.borderprices.com'] 
    : ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true,
}));
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/products', productRoutes);
app.use('/api/compare', comparisonRoutes);
app.use('/api/affiliate', affiliateRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/cart', shoppingCartRoutes);

app.get('/health', async (req, res) => {
  try {
    await db.raw('SELECT 1');
    await redisClient.ping();
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        database: 'connected',
        redis: 'connected',
      },
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

app.get('/', (req, res) => {
  res.json({
    message: 'Border Price Checker API',
    version: '1.0.0',
    documentation: '/api/docs',
    health: '/health',
  });
});

app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
  });
});

app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', error);
  
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : error.message,
  });
});

const startServer = async () => {
  try {
    await redisClient.connect();
    console.log('✅ Connected to Redis');
    
    await db.raw('SELECT 1');
    console.log('✅ Connected to PostgreSQL');
    
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📖 API Documentation: http://localhost:${PORT}`);
      console.log(`🏥 Health Check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  try {
    await redisClient.disconnect();
    await db.destroy();
    console.log('✅ Connections closed');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during shutdown:', error);
    process.exit(1);
  }
});

startServer();
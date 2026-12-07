import express from 'express';
import cors from 'cors';
import { apiRouter } from '../server/api.ts';
import { marketDataService } from '../server/marketData.ts';

const app = express();

app.use(cors());
app.use(express.json());

// Start market data service if not already started
try {
  marketDataService.start();
} catch (e) {
  console.warn('[Vercel Serverless] Market data service start warning:', e);
}

// Mount API routes
app.use('/api', apiRouter);

// Export for Vercel Serverless function handler
export default app;

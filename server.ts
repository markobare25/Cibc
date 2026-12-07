import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { apiRouter, resolveUserFromToken } from './server/api.ts';
import { marketDataService } from './server/marketData.ts';
import { chatService } from './server/chatService.ts';
import { tradeSyncService } from './server/tradeSync.ts';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.use(cors());
  app.use(express.json());

  // Mount API router
  app.use('/api', apiRouter);

  // Initialize and hydrate Live Market Data Streaming Engine before serving traffic
  await marketDataService.start();

  // Attach WebSocket server for real-time market stream, trade sync & support chat
  const marketWss = new WebSocketServer({ noServer: true });
  const chatWss = new WebSocketServer({ noServer: true });
  const tradeWss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url || '', `http://${request.headers.host || 'localhost'}`);
      const pathname = url.pathname;
      if (pathname === '/api/market-stream') {
        marketWss.handleUpgrade(request, socket, head, (ws) => {
          marketDataService.addWsClient(ws);
        });
      } else if (pathname === '/api/trade-stream') {
        const token = url.searchParams.get('token');
        resolveUserFromToken(token)
          .then((user) => {
            if (!user) {
              socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
              socket.destroy();
              return;
            }
            tradeWss.handleUpgrade(request, socket, head, (ws) => {
              tradeSyncService.addWsClient(user.id, ws);
            });
          })
          .catch(() => {
            socket.destroy();
          });
      } else if (pathname === '/api/chat-stream') {
        chatWss.handleUpgrade(request, socket, head, (ws) => {
          const clientId = url.searchParams.get('clientId') || '';
          const role = url.searchParams.get('role') || 'client';
          chatService.addWsClient(ws, { clientId, role });
        });
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  if (!isProduction) {
    // Development mode with Vite middleware
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);

    // Dev SPA fallback route
    app.use('*', async (req, res, next) => {
      const url = req.originalUrl;
      if (url.startsWith('/api')) {
        return next();
      }
      try {
        let template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    // Production mode: Serve built static files from dist
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    } else {
      console.warn('Production build dist/ directory not found. Please run "npm run build" first.');
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ApexMarkets full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});


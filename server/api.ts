import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import {
  getAllClients,
  getClientById,
  getClientByEmail,
  createClient,
  updateClientBalance,
  updateClientVerification,
  verifyAdminCredentials,
  verifyPassword,
  loadDatabase,
  getCopyTradingStatus,
  applyForCopyCode,
  verifyCopyCode,
  recordCopiedStrategy,
  stopCopiedStrategy,
  getUserPositions,
  getUserTradeHistory,
  createTradePosition,
  modifyTradePosition,
  closeTradePosition,
  calculatePnL,
  getUserPendingOrders,
  createPendingOrder,
  modifyPendingOrder,
  cancelPendingOrderRecord,
  triggerPendingOrderRecord,
  evaluateOrdersForQuote,
  updateClientFavorites,
  getChatSessions,
  getChatMessages,
  addChatMessage,
  markChatSessionAsRead,
  processClientDeposit,
  updateClientDemoBalance,
  getUserTransactions,
  recordUserWithdrawal,
  recordUserTransfer,
  getAppReviewsSummary,
  submitAppReview,
  voteAppReviewHelpful,
} from './db.ts';
import { marketDataService, checkMarketSession } from './marketData.ts';
import { chatService } from './chatService.ts';
import { tradeSyncService } from './tradeSync.ts';

const JWT_SECRET = process.env.JWT_SECRET || 'apex-markets-institutional-secret-jwt-key-2026';

export const apiRouter = express.Router();

// Middleware to parse JSON
apiRouter.use(express.json());

// Token helper
function signToken(payload: string | object | Buffer, expiresIn: string | number = '7d'): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn } as jwt.SignOptions);
}

// Resolve authenticated client identity from bearer/WS token
export async function resolveUserFromToken(token?: string | null): Promise<{ id: string; email: string; role: string } | null> {
  if (!token) return null;
  try {
    if (!token.startsWith('local_token_')) {
      const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string; role: string };
      if (decoded.role === 'client') {
        return decoded;
      }
    }
  } catch {
    // Continue to local_token or database lookup
  }

  if (token.startsWith('local_token_')) {
    const parts = token.split('_');
    const clientId = parts[2];
    const db = loadDatabase();
    let client = db.clients.find((c) => c.id === clientId || token.includes(c.id));
    if (!client && clientId) {
      client = await getClientById(clientId);
    }
    if (client) {
      return { id: client.id, email: client.email, role: 'client' };
    }
  }

  const db = loadDatabase();
  const matchedClient = db.clients.find((c) => token.includes(c.id));
  if (matchedClient) {
    return { id: matchedClient.id, email: matchedClient.email, role: 'client' };
  }

  return null;
}

// Attach server-side automated SL/TP & Pending order evaluation on genuine live ticks
marketDataService.onQuoteUpdate((quote) => {
  evaluateOrdersForQuote(
    quote,
    (userId, res) => {
      tradeSyncService.emitToUser(userId, 'POSITION_CLOSED', {
        closedTrade: res.closedTrade,
        realizedPnL: res.realizedPnL,
        newBalance: res.newBalance,
        isDemo: res.isDemo,
        autoTriggered: true,
      });
      tradeSyncService.emitToUser(userId, 'BALANCE_UPDATED', {
        balance: res.isDemo ? undefined : res.newBalance,
        demoBalance: res.isDemo ? res.newBalance : undefined,
      });
    },
    (userId, orderId, position) => {
      tradeSyncService.emitToUser(userId, 'PENDING_TRIGGERED', {
        orderId,
        position,
        autoTriggered: true,
      });
    }
  ).catch((err) => console.warn('[TradeMonitor] Quote evaluation error:', err));
});

// Client authentication middleware
async function authenticateClient(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  const resolved = await resolveUserFromToken(token);
  if (resolved) {
    (req as any).user = resolved;
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized: Session expired or invalid' });
}

// Admin authentication middleware
function authenticateAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Admin authorization required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string; role: string };
    if (decoded.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Administrator privileges required' });
    }
    (req as any).admin = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized: Admin session expired or invalid' });
  }
}

// ----------------------------------------------------
// CLIENT AUTH ROUTES
// ----------------------------------------------------

// 1. Client Registration
apiRouter.post('/auth/register', async (req: Request, res: Response) => {
  const { fullName, email, phone, password, country, referralCode } = req.body;

  if (!fullName || !email || !phone || !password) {
    return res.status(400).json({ error: 'Please provide all required fields (Name, Email, Phone, Password).' });
  }

  const result = await createClient({
    fullName,
    email,
    phone,
    password,
    country,
    referralCode,
    initialBalance: 0.00, // Starts at 0.00 as specified in prompt
  });

  if (!result.success) {
    return res.status(409).json({
      error: result.error,
      conflictField: result.conflictField,
    });
  }

  const client = result.client!;
  const token = signToken({ id: client.id, email: client.email, role: 'client' });

  return res.status(201).json({
    success: true,
    token,
    user: client,
    message: 'Account registered successfully.',
  });
});

// 2. Client Login
apiRouter.post('/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Please enter both your email address and password.' });
  }

  const client = await getClientByEmail(email);
  if (!client) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const isMatch = verifyPassword(password, client.passwordHash);
  if (!isMatch) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = signToken({ id: client.id, email: client.email, role: 'client' });
  const { passwordHash: _p, ...safeClient } = client;

  return res.json({
    success: true,
    token,
    user: safeClient,
  });
});

// 3. Current Client Profile & Real-Time Balance Sync
apiRouter.get('/auth/me', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const client = await getClientById(userId);

  if (!client) {
    return res.status(404).json({ error: 'Client account not found.' });
  }

  const { passwordHash: _p, ...safeClient } = client;
  const demoBalance = safeClient.demoBalance !== undefined ? safeClient.demoBalance : 10000.00;
  safeClient.demoBalance = demoBalance;

  return res.json({
    success: true,
    user: safeClient,
    balance: safeClient.balance,
    demoBalance,
  });
});

// 4. Update Client Verification Status (Permanent Storage)
apiRouter.post('/auth/verify', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const { isVerified = true, kycStatus = 'approved' } = req.body;

  const result = await updateClientVerification(userId, Boolean(isVerified), kycStatus);
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Failed to update verification status' });
  }

  return res.json({
    success: true,
    user: result.client,
  });
});

// 5. Persist User Instrument Favorites Across Sessions & Devices
apiRouter.post('/auth/favorites', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const { favorites } = req.body;

  if (!Array.isArray(favorites)) {
    return res.status(400).json({ error: 'Favorites must be an array of instrument symbols.' });
  }

  const result = await updateClientFavorites(userId, favorites);
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Failed to update favorites' });
  }

  tradeSyncService.emitToUser(userId, 'FAVORITES_UPDATED', { favorites: result.favorites });

  return res.json({
    success: true,
    favorites: result.favorites,
  });
});

// ----------------------------------------------------
// COPY TRADING HUB ROUTES
// ----------------------------------------------------

// Status: active copied strategies & approved applications
apiRouter.get('/copy-trading/status', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const status = await getCopyTradingStatus(userId);
  return res.json({ success: true, ...status });
});

// Apply for Copy Code
apiRouter.post('/copy-trading/apply', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const userEmail = (req as any).user.email;
  const { strategyId, strategyName, managerCode, note } = req.body;

  if (!strategyId || !managerCode) {
    return res.status(400).json({ error: 'Missing strategy identification or manager code requirement.' });
  }

  const client = await getClientById(userId);
  if (!client || (client.balance || 0) <= 0) {
    return res.status(400).json({
      error: 'You have no balance. Please proceed to fund your account to apply for a copy code.',
      noBalance: true,
    });
  }

  const result = await applyForCopyCode(
    userId,
    userEmail,
    strategyId,
    strategyName || 'Strategy Manager',
    managerCode,
    note
  );

  return res.json(result);
});

// Verify Entered Copy Code
apiRouter.post('/copy-trading/verify', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const userEmail = (req as any).user.email;
  const { strategyId, strategyName, code, managerCode } = req.body;

  if (!strategyId || !code || !managerCode) {
    return res.status(400).json({ error: 'Please enter a valid copy code.' });
  }

  const result = await verifyCopyCode(
    userId,
    userEmail,
    strategyId,
    strategyName || 'Strategy Manager',
    code,
    managerCode
  );

  if (!result.success) {
    return res.status(400).json(result);
  }

  return res.json(result);
});

// Execute Copy Strategy Allocation
apiRouter.post('/copy-trading/copy', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const { strategyId, strategyName, amount, copyCode, managerCode } = req.body;

  if (!strategyId || !amount || !copyCode || !managerCode) {
    return res.status(400).json({ error: 'Invalid copy parameters or missing copy code.' });
  }

  const result = await recordCopiedStrategy(
    userId,
    strategyId,
    strategyName || 'Strategy Manager',
    Number(amount),
    copyCode,
    managerCode
  );

  if (!result.success) {
    return res.status(403).json(result);
  }

  return res.json(result);
});

// Stop Copy Strategy
apiRouter.post('/copy-trading/stop', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const { strategyId } = req.body;

  if (!strategyId) {
    return res.status(400).json({ error: 'Missing strategyId.' });
  }

  const result = await stopCopiedStrategy(userId, strategyId);
  return res.json(result);
});

// ----------------------------------------------------
// LIVE MARKET DATA & STREAMING ROUTES
// ----------------------------------------------------

// 1. Get snapshot of all live quotes
apiRouter.get('/trading/market-prices', (_req: Request, res: Response) => {
  const quotes = marketDataService.getQuotes();
  const status = marketDataService.getStatus();
  return res.json({
    success: true,
    quotes,
    status,
  });
});

// 2. Get market data feed health & status
apiRouter.get('/trading/market-status', (_req: Request, res: Response) => {
  const status = marketDataService.getStatus();
  return res.json({
    success: true,
    status,
  });
});

// 3. Server-Sent Events (SSE) streaming fallback for live quotes
apiRouter.get('/trading/market-stream/sse', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  marketDataService.addSseClient(res);

  req.on('close', () => {
    // Client closed connection
  });
});

// ----------------------------------------------------
// PERSISTENT TRADING & ACCOUNT STATE ROUTES
// ----------------------------------------------------

// 0. Deposit with First Deposit 30% Bonus & Affiliate Commission Logic
apiRouter.post('/trading/deposit', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const { amount, method = 'Crypto Deposit' } = req.body;

  const numAmount = Number(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Please specify a valid deposit amount greater than 0.' });
  }

  const result = await processClientDeposit(userId, numAmount, method);
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Deposit failed' });
  }

  tradeSyncService.emitToUser(userId, 'BALANCE_UPDATED', {
    balance: result.newBalance,
  });

  return res.status(200).json({
    success: true,
    client: result.client,
    bonusAmount: result.bonusAmount,
    totalCredited: result.totalCredited,
    previousBalance: result.previousBalance,
    newBalance: result.newBalance,
    message: result.message,
  });
});

// 0b. User Withdraw funds
apiRouter.post('/trading/withdraw', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const { amount, method = 'Crypto Withdrawal', destination = 'External Wallet' } = req.body;

  const numAmount = Number(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Please specify a valid withdrawal amount greater than 0.' });
  }

  const result = await recordUserWithdrawal(userId, numAmount, method, destination);
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Withdrawal failed' });
  }

  tradeSyncService.emitToUser(userId, 'BALANCE_UPDATED', {
    balance: result.newBalance,
  });

  return res.status(200).json({
    success: true,
    newBalance: result.newBalance,
    transaction: result.transaction,
    message: `Withdrawal of $${numAmount.toFixed(2)} USD requested successfully.`,
  });
});

// 0c. User Internal Transfer funds
apiRouter.post('/trading/transfer', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const { from = 'trading', to = 'funding', amount } = req.body;

  const numAmount = Number(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: 'Please specify a valid transfer amount greater than 0.' });
  }

  const result = await recordUserTransfer(userId, from, to, numAmount);
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Transfer failed' });
  }

  return res.status(200).json({
    success: true,
    transaction: result.transaction,
    message: `Transferred $${numAmount.toFixed(2)} USD from ${from} to ${to}.`,
  });
});

// 0d. Get user's complete persistent transaction history
apiRouter.get('/trading/transactions', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const transactions = await getUserTransactions(userId);
  return res.json({
    success: true,
    transactions,
  });
});

// 1. Get user's open positions with recalculated live PnL from latest market quotes
apiRouter.get('/trading/positions', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const accountType = (req.query.accountType || req.query.environment) as 'real' | 'demo' | undefined;
  const positions = await getUserPositions(userId, accountType);

  const liveRates = marketDataService.getRateMap();

  const updatedPositions = positions.map((pos) => {
    const quote = marketDataService.getQuote(pos.symbol);
    if (!quote || quote.price <= 0) return pos;

    const currentRate = pos.type === 'BUY' ? (quote.bid > 0 ? quote.bid : quote.price) : (quote.ask > 0 ? quote.ask : quote.price);
    const pnl = calculatePnL(pos.type, pos.openPrice, currentRate, pos.volume, pos.symbol, liveRates);

    return {
      ...pos,
      currentPrice: currentRate,
      pnl,
    };
  });

  return res.json({
    success: true,
    positions: updatedPositions,
  });
});

// 2. Open a new trade position (supports Live & Demo with accurate margin and live quote validation)
apiRouter.post('/trading/positions', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const { symbol, type, volume, sl, tp, accountId, openPrice, accountType, environment, clientOrderId } = req.body;

  if (!symbol || !type || !volume || volume <= 0) {
    return res.status(400).json({ error: 'Please provide valid trade parameters (symbol, type, volume > 0).' });
  }

  if (type !== 'BUY' && type !== 'SELL') {
    return res.status(400).json({ error: 'Trade direction must be BUY or SELL.' });
  }

  const quote = marketDataService.getQuote(symbol);
  if (!quote || quote.price <= 0 || quote.isUnavailable) {
    return res.status(503).json({ error: `Live market quote is currently unavailable for ${symbol}. Please try again shortly.` });
  }

  // Enforce market operating hours session check
  const session = checkMarketSession(symbol, quote.category);
  if (!session.isOpen) {
    return res.status(400).json({
      error: `Market is currently closed for ${symbol}. New order execution is disabled until market open${session.nextOpenText ? ` (${session.nextOpenText})` : ''}.`,
    });
  }

  // Server-authoritative live execution price (BUY @ Ask, SELL @ Bid)
  const sideQuote = type === 'BUY' ? (quote.ask > 0 ? quote.ask : quote.price) : (quote.bid > 0 ? quote.bid : quote.price);
  const executionPrice = (typeof openPrice === 'number' && openPrice > 0 && Math.abs(openPrice - sideQuote) / sideQuote < 0.005)
    ? Number(openPrice.toFixed(quote.digits))
    : Number(sideQuote.toFixed(quote.digits));

  const targetEnv = (accountType || environment || (accountId && accountId.toLowerCase().includes('demo') ? 'demo' : 'real')) as 'real' | 'demo';

  const result = await createTradePosition(userId, {
    accountId,
    accountType: targetEnv,
    environment: targetEnv,
    symbol,
    type,
    volume: Number(volume),
    openPrice: executionPrice,
    sl: sl ? Number(sl) : undefined,
    tp: tp ? Number(tp) : undefined,
    clientOrderId,
  });

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  tradeSyncService.emitToUser(result.position!.userId, 'POSITION_OPENED', {
    position: result.position,
  });

  return res.status(201).json({
    success: true,
    position: result.position,
    message: `Filled ${type} ${volume} lot(s) ${symbol} at ${executionPrice.toFixed(quote.digits)}${targetEnv === 'demo' ? ' (Demo)' : ''}.`,
  });
});

// 2b. Modify an open position (Stop Loss / Take Profit)
apiRouter.patch('/trading/positions/:id', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const positionId = req.params.id;
  const { sl, tp } = req.body || {};

  const result = await modifyTradePosition(userId, positionId, { sl, tp });
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Failed to update position.' });
  }

  tradeSyncService.emitToUser(result.position!.userId, 'POSITION_UPDATED', {
    position: result.position,
  });

  return res.json({
    success: true,
    position: result.position,
    message: `Updated position ${positionId}.`,
  });
});

// 3. Close an open position with realized PnL applied to appropriate wallet balance
apiRouter.post('/trading/positions/:id/close', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const positionId = req.params.id;
  const { closingPrice: reqClosingPrice, pnl: reqPnl } = req.body || {};

  const result = await closeTradePosition(
    userId,
    positionId,
    reqClosingPrice !== undefined && Number(reqClosingPrice) > 0 ? Number(reqClosingPrice) : undefined,
    reqPnl !== undefined && reqPnl !== null && !isNaN(Number(reqPnl)) ? Number(reqPnl) : undefined
  );

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  const targetUid = result.userId || userId;
  tradeSyncService.emitToUser(targetUid, 'POSITION_CLOSED', {
    closedTrade: result.closedTrade,
    realizedPnL: result.realizedPnL,
    newBalance: result.newBalance,
    isDemo: result.isDemo,
  });
  tradeSyncService.emitToUser(targetUid, 'BALANCE_UPDATED', {
    balance: result.isDemo ? undefined : result.newBalance,
    demoBalance: result.isDemo ? result.newBalance : undefined,
  });

  return res.json({
    success: true,
    closedTrade: result.closedTrade,
    realizedPnL: result.realizedPnL,
    newBalance: result.newBalance,
    message: `Closed position ${positionId}. Realized P&L: ${result.realizedPnL! >= 0 ? '+' : ''}$${result.realizedPnL!.toFixed(2)} USD.`,
  });
});

// 4. Get permanent trade history (Live & Demo)
apiRouter.get('/trading/history', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const accountType = (req.query.accountType || req.query.environment) as 'real' | 'demo' | undefined;
  const tradeHistory = await getUserTradeHistory(userId, accountType);
  return res.json({
    success: true,
    tradeHistory,
  });
});

// 5. Get pending orders (Live & Demo)
apiRouter.get('/trading/pending', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const accountType = (req.query.accountType || req.query.environment) as 'real' | 'demo' | undefined;
  const pendingOrders = await getUserPendingOrders(userId, accountType);
  return res.json({
    success: true,
    pendingOrders,
  });
});

// 6. Create a pending order (Live & Demo)
apiRouter.post('/trading/pending', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const { symbol, type, volume, orderPrice, sl, tp, accountId, accountType, environment } = req.body;

  if (!symbol || !type || !volume || !orderPrice) {
    return res.status(400).json({ error: 'Please provide symbol, type, volume, and orderPrice.' });
  }

  const validTypes = ['BUY_LIMIT', 'SELL_LIMIT', 'BUY_STOP', 'SELL_STOP'];
  if (!validTypes.includes(type)) {
    return res.status(400).json({ error: `Invalid pending order type. Must be one of: ${validTypes.join(', ')}` });
  }

  const quote = marketDataService.getQuote(symbol);
  if (!quote || quote.price <= 0 || quote.isUnavailable) {
    return res.status(503).json({ error: `Live market quote is currently unavailable for ${symbol}.` });
  }

  const session = checkMarketSession(symbol, quote.category);
  if (!session.isOpen) {
    return res.status(400).json({
      error: `Market is currently closed for ${symbol} (${session.statusText}). Pending order placement is disabled until market open${session.nextOpenText ? ` (${session.nextOpenText})` : ''}.`,
    });
  }

  const targetEnv = (accountType || environment || (accountId && accountId.toLowerCase().includes('demo') ? 'demo' : 'real')) as 'real' | 'demo';

  const result = await createPendingOrder(userId, {
    accountId,
    accountType: targetEnv,
    environment: targetEnv,
    symbol,
    type,
    volume: Number(volume),
    orderPrice: Number(orderPrice),
    sl: sl ? Number(sl) : undefined,
    tp: tp ? Number(tp) : undefined,
  });

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  tradeSyncService.emitToUser(result.pendingOrder!.userId, 'PENDING_CREATED', {
    pendingOrder: result.pendingOrder,
  });

  return res.status(201).json({
    success: true,
    pendingOrder: result.pendingOrder,
    message: `Placed pending order: ${type.replace('_', ' ')} ${volume} ${symbol} @ ${orderPrice}.`,
  });
});

// 6b. Modify a pending order
apiRouter.patch('/trading/pending/:id', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const orderId = req.params.id;
  const { sl, tp, orderPrice, volume } = req.body || {};

  const result = await modifyPendingOrder(userId, orderId, { sl, tp, orderPrice, volume });
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Failed to update pending order.' });
  }

  tradeSyncService.emitToUser(result.pendingOrder!.userId, 'PENDING_UPDATED', {
    pendingOrder: result.pendingOrder,
  });

  return res.json({
    success: true,
    pendingOrder: result.pendingOrder,
  });
});

// 7. Cancel a pending order
apiRouter.post('/trading/pending/:id/cancel', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const orderId = req.params.id;

  const result = await cancelPendingOrderRecord(userId, orderId);
  if (!result.success) {
    return res.status(404).json({ error: result.error || 'Failed to cancel order.' });
  }

  tradeSyncService.emitToUser(userId, 'PENDING_CANCELLED', { orderId });

  return res.json({
    success: true,
    message: `Pending order ${orderId} cancelled.`,
  });
});

// 8. Trigger a pending order (converts into an active market position)
apiRouter.post('/trading/pending/:id/trigger', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const orderId = req.params.id;
  const { executionPrice } = req.body;

  if (!executionPrice || Number(executionPrice) <= 0) {
    return res.status(400).json({ error: 'Valid executionPrice is required to trigger pending order.' });
  }

  const result = await triggerPendingOrderRecord(userId, orderId, Number(executionPrice));
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Failed to trigger pending order.' });
  }

  tradeSyncService.emitToUser(result.userId || userId, 'PENDING_TRIGGERED', {
    orderId,
    position: result.position,
  });

  return res.json({
    success: true,
    position: result.position,
    message: `Pending order ${orderId} triggered and converted to active position at ${executionPrice}.`,
  });
});

// 9. Update Demo Balance
apiRouter.post('/trading/demo-balance', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id;
  const { action = 'add', amount } = req.body;
  const numAmount = Number(amount);
  if (isNaN(numAmount) || numAmount < 0) {
    return res.status(400).json({ error: 'Please specify a valid numeric amount.' });
  }

  const result = await updateClientDemoBalance(userId, {
    action: action === 'set' ? 'set' : 'add',
    amount: numAmount,
  });

  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Failed to update demo balance' });
  }

  tradeSyncService.emitToUser(userId, 'BALANCE_UPDATED', {
    demoBalance: result.demoBalance,
  });

  return res.json({
    success: true,
    demoBalance: result.demoBalance,
    message: `Demo balance updated to $${result.demoBalance?.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD.`,
  });
});

// ----------------------------------------------------
// ADMIN ROUTES
// ----------------------------------------------------

// 1. Admin Login
apiRouter.post('/admin/login', (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Please enter both administrator email and password.' });
  }

  const { isValid, admin } = verifyAdminCredentials(email, password);
  if (!isValid || !admin) {
    return res.status(401).json({ error: 'Invalid administrator credentials or unauthorized access.' });
  }

  const token = signToken({ id: admin.id, email: admin.email, role: 'admin' }, '24h');

  return res.json({
    success: true,
    token,
    admin: {
      id: admin.id,
      email: admin.email,
      role: 'admin',
    },
  });
});

// 2. Verify Admin Token
apiRouter.get('/admin/me', authenticateAdmin, (req: Request, res: Response) => {
  return res.json({
    success: true,
    admin: (req as any).admin,
  });
});

// 3. Get All Registered Clients
apiRouter.get('/admin/clients', authenticateAdmin, async (req: Request, res: Response) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const clients = await getAllClients();

  if (!search) {
    return res.json({
      success: true,
      total: clients.length,
      clients,
    });
  }

  const filtered = clients.filter((c) => {
    return (
      c.fullName.toLowerCase().includes(search) ||
      c.email.toLowerCase().includes(search) ||
      c.phone.replace(/[\s\-\(\)]/g, '').includes(search.replace(/[\s\-\(\)]/g, '')) ||
      c.accountNumber.includes(search)
    );
  });

  return res.json({
    success: true,
    total: filtered.length,
    clients: filtered,
  });
});

// 4. Update Client Account Balance
apiRouter.post('/admin/clients/:id/balance', authenticateAdmin, async (req: Request, res: Response) => {
  const clientId = req.params.id;
  const { action, amount, note } = req.body;

  if (!action || (action !== 'add' && action !== 'set')) {
    return res.status(400).json({ error: "Invalid action. Must be 'add' or 'set'." });
  }

  const numericAmount = Number(amount);
  if (isNaN(numericAmount) || (action === 'set' && numericAmount < 0) || (action === 'add' && numericAmount === 0)) {
    return res.status(400).json({ error: 'Please enter a valid numeric balance amount.' });
  }

  const adminEmail = (req as any).admin.email;

  const result = await updateClientBalance(clientId, {
    action,
    amount: numericAmount,
    note,
    adminEmail,
  });

  if (!result.success) {
    return res.status(404).json({ error: result.error });
  }

  tradeSyncService.emitToUser(clientId, 'BALANCE_UPDATED', {
    balance: result.newBalance,
  });

  return res.json({
    success: true,
    client: result.client,
    previousBalance: result.previousBalance,
    newBalance: result.newBalance,
    message: `Client balance updated successfully to $${result.newBalance?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD.`,
  });
});

// 5. Update Client Verification Status (Admin)
apiRouter.post('/admin/clients/:id/verification', authenticateAdmin, async (req: Request, res: Response) => {
  const clientId = req.params.id;
  const { isVerified = true, kycStatus = 'approved' } = req.body;

  const result = await updateClientVerification(clientId, Boolean(isVerified), kycStatus);
  if (!result.success) {
    return res.status(404).json({ error: result.error });
  }

  return res.json({
    success: true,
    client: result.client,
  });
});

// 6. Get Audit Transactions
apiRouter.get('/admin/transactions', authenticateAdmin, (_req: Request, res: Response) => {
  const db = loadDatabase();
  return res.json({
    success: true,
    transactions: db.transactions,
  });
});

// ----------------------------------------------------
// REAL-TIME SUPPORT CHAT ROUTES
// ----------------------------------------------------

// 1. Get all chat sessions (Admin support panel or client lookup)
apiRouter.get('/chat/sessions', async (req: Request, res: Response) => {
  const sessions = getChatSessions();
  return res.json({
    success: true,
    total: sessions.length,
    sessions,
  });
});

// 2. Get chat message history for a specific client
apiRouter.get('/chat/messages/:clientId', async (req: Request, res: Response) => {
  const clientId = req.params.clientId;
  if (!clientId) {
    return res.status(400).json({ error: 'Missing clientId parameter.' });
  }

  const messages = getChatMessages(clientId);
  return res.json({
    success: true,
    clientId,
    total: messages.length,
    messages,
  });
});

// 3. Send a chat message (From Client or Admin)
apiRouter.post('/chat/send', async (req: Request, res: Response) => {
  const { clientId, clientName, accountNumber, sender, senderName, text } = req.body;

  if (!clientId || !text?.trim()) {
    return res.status(400).json({ error: 'Missing clientId or message text.' });
  }

  const result = await addChatMessage({
    clientId,
    clientName: clientName || 'Trader Client',
    accountNumber: accountNumber || '224000000',
    sender: sender === 'admin' ? 'admin' : 'client',
    senderName: senderName || (sender === 'admin' ? 'CIBCMARKETS Support' : clientName || 'Client'),
    text: text.trim(),
  });

  // Broadcast to all connected WebSocket clients in real time
  chatService.broadcastNewMessage(result.message, result.session);

  return res.status(201).json({
    success: true,
    message: result.message,
    session: result.session,
  });
});

// 4. Mark chat session as read
apiRouter.post('/chat/read', async (req: Request, res: Response) => {
  const { clientId, readBy = 'admin' } = req.body;

  if (!clientId) {
    return res.status(400).json({ error: 'Missing clientId parameter.' });
  }

  const session = await markChatSessionAsRead(clientId, readBy);
  if (session) {
    chatService.broadcastSessionUpdate(session);
  }

  return res.json({
    success: true,
    session,
  });
});

// ----------------------------------------------------
// APP STORE LISTING: RATINGS & REVIEWS (ANTI-SPAM + DB)
// ----------------------------------------------------
const reviewRateLimitMap = new Map<string, number[]>();

function isRateLimited(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (reviewRateLimitMap.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    reviewRateLimitMap.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  reviewRateLimitMap.set(key, timestamps);
  return false;
}

// 1. Get verified app reviews & real breakdown (supports pagination up to 50+)
apiRouter.get('/reviews', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  const viewer = await resolveUserFromToken(token);

  const ratingFilter = req.query.rating ? Number(req.query.rating) : undefined;
  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : 10;

  const result = await getAppReviewsSummary({
    ratingFilter,
    page,
    limit,
    viewerUserId: viewer?.id,
  });

  return res.json({
    success: true,
    ...result,
  });
});

// 2. Submit a new genuine user review (requires authenticated client token, 1 per user)
apiRouter.post('/reviews', authenticateClient, async (req: Request, res: Response) => {
  const userId = (req as any).user.id as string;
  if (isRateLimited(`rev:${userId}`, 5, 60_000)) {
    return res.status(429).json({ error: 'Too many review attempts. Please wait a minute and try again.' });
  }

  const { rating, comment } = req.body || {};
  const result = await submitAppReview(userId, Number(rating), String(comment || ''));
  if (!result.success) {
    return res.status(result.status || 400).json({ error: result.error });
  }

  return res.status(201).json({
    success: true,
    review: result.review,
    message: 'Your review has been published.',
  });
});

// 3. Vote helpful Yes / No on a review (deduplicated per user or hashed visitor key)
apiRouter.post('/reviews/:id/helpful', async (req: Request, res: Response) => {
  const reviewId = String(req.params.id || '').trim();
  const vote = req.body?.vote === 'no' ? 'no' : req.body?.vote === 'yes' ? 'yes' : null;
  if (!reviewId || !vote) {
    return res.status(400).json({ error: 'Valid review ID and vote (yes/no) are required.' });
  }

  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  const viewer = await resolveUserFromToken(token);

  const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';
  const ua = String(req.headers['user-agent'] || '');
  const voterKey = viewer
    ? `u:${viewer.id}`
    : `v:${crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 16)}`;

  if (isRateLimited(`vote:${voterKey}`, 20, 60_000)) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please try again shortly.' });
  }

  const result = await voteAppReviewHelpful(reviewId, vote, voterKey);
  if (!result.success) {
    return res.status(result.status || 400).json({
      error: result.error,
      helpfulYes: result.helpfulYes,
      helpfulNo: result.helpfulNo,
    });
  }

  return res.json({
    success: true,
    helpfulYes: result.helpfulYes,
    helpfulNo: result.helpfulNo,
  });
});

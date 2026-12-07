import WebSocket from 'ws';

export type TradeSyncEvent =
  | 'POSITION_OPENED'
  | 'POSITION_UPDATED'
  | 'POSITION_CLOSED'
  | 'PENDING_CREATED'
  | 'PENDING_UPDATED'
  | 'PENDING_CANCELLED'
  | 'PENDING_TRIGGERED'
  | 'BALANCE_UPDATED'
  | 'FAVORITES_UPDATED'
  | 'STATE_SYNC';

class TradeSyncService {
  private clientsByUser: Map<string, Set<WebSocket>> = new Map();

  public addWsClient(userId: string, ws: WebSocket): void {
    const cleanId = (userId || '').trim();
    if (!cleanId) {
      ws.close(1008, 'Unauthorized');
      return;
    }

    let sockets = this.clientsByUser.get(cleanId);
    if (!sockets) {
      sockets = new Set<WebSocket>();
      this.clientsByUser.set(cleanId, sockets);
    }
    sockets.add(ws);

    try {
      ws.send(
        JSON.stringify({
          type: 'TRADE_SYNC_CONNECTED',
          userId: cleanId,
          timestamp: Date.now(),
        })
      );
    } catch {
      // ignore send error on initial handshake
    }

    const cleanup = () => {
      const set = this.clientsByUser.get(cleanId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          this.clientsByUser.delete(cleanId);
        }
      }
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg?.type === 'PING' && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
        }
      } catch {
        // ignore invalid frames
      }
    });
  }

  public emitToUser(userId: string, event: TradeSyncEvent, payload: any): void {
    const cleanId = (userId || '').trim();
    if (!cleanId) return;

    const sockets = this.clientsByUser.get(cleanId);
    if (!sockets || sockets.size === 0) return;

    const message = JSON.stringify({
      type: 'TRADE_SYNC',
      event,
      payload,
      timestamp: Date.now(),
    });

    sockets.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(message);
        } catch {
          // ignore individual socket failure
        }
      }
    });
  }

  public getConnectedClientCount(userId?: string): number {
    if (userId) {
      return this.clientsByUser.get(userId)?.size || 0;
    }
    let total = 0;
    this.clientsByUser.forEach((set) => {
      total += set.size;
    });
    return total;
  }
}

export const tradeSyncService = new TradeSyncService();

import WebSocket from 'ws';
import {
  type SupportChatMessage,
  type SupportChatSession,
  addChatMessage,
  getChatMessages,
  getChatSessions,
  markChatSessionAsRead,
} from './db.ts';

interface ChatWsClient {
  ws: WebSocket;
  clientId?: string;
  role: 'client' | 'admin';
}

class ChatService {
  private wsClients: Set<ChatWsClient> = new Set();

  public addWsClient(ws: WebSocket, meta: { clientId?: string; role: string }): void {
    const clientMeta: ChatWsClient = {
      ws,
      clientId: meta.clientId,
      role: meta.role === 'admin' ? 'admin' : 'client',
    };

    this.wsClients.add(clientMeta);

    // Send initial connection acknowledgement and snapshot if admin
    ws.send(
      JSON.stringify({
        type: 'CONNECTED',
        role: clientMeta.role,
        clientId: clientMeta.clientId,
        timestamp: Date.now(),
      })
    );

    if (clientMeta.role === 'admin') {
      const sessions = getChatSessions();
      ws.send(
        JSON.stringify({
          type: 'SESSIONS_SNAPSHOT',
          sessions,
        })
      );
    } else if (clientMeta.clientId) {
      const messages = getChatMessages(clientMeta.clientId);
      ws.send(
        JSON.stringify({
          type: 'MESSAGES_SNAPSHOT',
          clientId: clientMeta.clientId,
          messages,
        })
      );
    }

    ws.on('message', async (data) => {
      try {
        const payload = JSON.parse(data.toString());

        if (payload.type === 'PING') {
          ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
          return;
        }

        if (payload.type === 'SEND_MESSAGE') {
          const { clientId, clientName, accountNumber, sender, text, senderName } = payload;
          if (!clientId || !text?.trim()) return;

          const result = await addChatMessage({
            clientId,
            clientName: clientName || 'Trader Client',
            accountNumber: accountNumber || '224000000',
            sender: sender === 'admin' ? 'admin' : 'client',
            senderName: senderName || (sender === 'admin' ? 'CIBCMARKETS Support' : clientName || 'Client'),
            text: text.trim(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            readByClient: sender === 'client',
            readByAdmin: sender === 'admin',
          });

          this.broadcastNewMessage(result.message, result.session);
          return;
        }

        if (payload.type === 'MARK_READ') {
          const { clientId, readBy } = payload;
          if (!clientId) return;

          const updatedSession = await markChatSessionAsRead(clientId, readBy || 'admin');
          if (updatedSession) {
            this.broadcastSessionUpdate(updatedSession);
          }
          return;
        }
      } catch (err) {
        console.error('[ChatService] Error processing WebSocket message:', err);
      }
    });

    ws.on('close', () => {
      this.wsClients.delete(clientMeta);
    });

    ws.on('error', () => {
      this.wsClients.delete(clientMeta);
    });
  }

  public broadcastNewMessage(message: SupportChatMessage, session: SupportChatSession): void {
    const payload = JSON.stringify({
      type: 'NEW_MESSAGE',
      message,
      session,
    });

    this.wsClients.forEach((client) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        // Send to all admins, OR to the specific client whose chat session this is
        if (client.role === 'admin' || client.clientId === message.clientId) {
          client.ws.send(payload);
        }
      }
    });
  }

  public broadcastSessionUpdate(session: SupportChatSession): void {
    const payload = JSON.stringify({
      type: 'SESSION_UPDATED',
      session,
    });

    this.wsClients.forEach((client) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        if (client.role === 'admin' || client.clientId === session.clientId) {
          client.ws.send(payload);
        }
      }
    });
  }
}

export const chatService = new ChatService();

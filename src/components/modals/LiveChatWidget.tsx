import React, { useState, useEffect, useRef } from 'react';
import { useTrading } from '../../context/TradingContext';
import { chatApi, SupportChatMessage } from '../../services/api';
import { playMessageNotificationSound } from '../../utils/sound';
import {
  X,
  Send,
  Headphones,
  CheckCheck,
} from 'lucide-react';

export const LiveChatWidget: React.FC = () => {
  const { isLiveChatOpen, setIsLiveChatOpen, currentUser, activeAccount } = useTrading();

  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [unreadNewCount, setUnreadNewCount] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isWidgetOpenRef = useRef(isLiveChatOpen);
  isWidgetOpenRef.current = isLiveChatOpen;

  const quickQuestions = [
    'What are your spreads on Gold?',
    'What leverage is available?',
    'How do I deposit funds?',
    'Can an agent assist my account?',
  ];

  const clientId = currentUser?.id || `usr-${currentUser?.email?.replace(/[^a-zA-Z0-9]/g, '') || 'client'}`;
  const clientName = currentUser?.fullName || 'Trader Client';
  const accountNumber = activeAccount?.accountNumber || currentUser?.accountNumber || '224000000';

  // Auto-scroll helper
  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  // Initial load of messages for this client
  const loadMessageHistory = async () => {
    try {
      const history = await chatApi.getMessages(clientId);
      setMessages(history);
    } catch {
      // offline or initial fallback
    }
  };

  useEffect(() => {
    if (clientId) {
      loadMessageHistory();
    }
  }, [clientId]);

  // Real-time WebSocket connection
  useEffect(() => {
    if (!clientId) return;

    const cleanupWs = chatApi.createSocketConnection({
      role: 'client',
      clientId,
      onMessage: (data) => {
        if (data.type === 'CONNECTED') {
          setIsConnected(true);
        } else if (data.type === 'MESSAGES_SNAPSHOT' && Array.isArray(data.messages)) {
          if (data.messages.length > 0) {
            setMessages(data.messages);
            scrollToBottom('auto');
          }
        } else if (data.type === 'NEW_MESSAGE' && data.message) {
          const newMsg: SupportChatMessage = data.message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });

          // Play sound alert when incoming message arrives from admin
          if (newMsg.sender === 'admin') {
            playMessageNotificationSound();
            if (!isWidgetOpenRef.current) {
              setUnreadNewCount((c) => c + 1);
            } else {
              chatApi.markRead(clientId, 'client');
            }
          }

          scrollToBottom();
        }
      },
    });

    return () => {
      cleanupWs();
    };
  }, [clientId]);

  // When widget opens, mark read & scroll
  useEffect(() => {
    if (isLiveChatOpen) {
      setUnreadNewCount(0);
      chatApi.markRead(clientId, 'client');
      setTimeout(() => scrollToBottom('auto'), 100);
    }
  }, [isLiveChatOpen, clientId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  if (!isLiveChatOpen) return null;

  const handleSend = async (textToSend?: string) => {
    const messageContent = (textToSend !== undefined ? textToSend : inputText).trim();
    if (!messageContent || isSending) return;

    if (!textToSend) setInputText('');
    setIsSending(true);

    const now = Date.now();
    const optimisticMsg: SupportChatMessage = {
      id: `client-temp-${now}`,
      clientId,
      clientName,
      accountNumber,
      sender: 'client',
      senderName: clientName,
      text: messageContent,
      timestamp: new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      readByClient: true,
      readByAdmin: false,
      createdAt: now,
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    scrollToBottom();

    try {
      const res = await chatApi.sendMessage({
        clientId,
        clientName,
        accountNumber,
        sender: 'client',
        text: messageContent,
      });

      if (res.success && res.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === optimisticMsg.id ? res.message! : m))
        );
      }
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setIsSending(false);
      scrollToBottom();
    }
  };

  return (
    <div className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 sm:w-[400px] h-full sm:h-[580px] z-50 flex flex-col bg-white sm:rounded-3xl shadow-2xl border border-[#E0E0E0] overflow-hidden animate-fadeIn select-none">
      {/* Top Header */}
      <div className="p-4 bg-[#A81932] text-white flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-white text-[#A81932] flex items-center justify-center font-bold text-sm shadow-xs">
            <Headphones size={18} />
          </div>
          <div>
            <div className="text-xs font-black flex items-center gap-1.5 uppercase tracking-wide">
              <span>CIBCMARKETS Support Desk</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="Connected to Live Desk" />
            </div>
            <div className="text-[10px] text-white/90 flex items-center gap-1.5 font-medium">
              <span>Account #{accountNumber}</span>
              <span>•</span>
              <span className="text-emerald-300 font-bold">Live Agent Available</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsLiveChatOpen(false)}
            className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Close chat"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#F4F6F8]">
        {messages.map((m) => {
          const isUser = m.sender === 'client';
          return (
            <div
              key={m.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} animate-fadeIn`}
            >
              <div
                className={`max-w-[85%] p-3.5 rounded-2xl text-xs leading-relaxed shadow-2xs break-words ${
                  isUser
                    ? 'bg-[#A81932] text-white rounded-br-xs font-medium'
                    : 'bg-white border border-[#E0E0E0] text-[#222222] rounded-bl-xs font-normal'
                }`}
              >
                {m.text}
              </div>

              <div className="flex items-center gap-1 text-[9px] text-slate-400 mt-1 px-1">
                <span>{m.timestamp}</span>
                {isUser && (
                  <span title={m.readByAdmin ? 'Read by support agent' : 'Delivered to support desk'}>
                    <CheckCheck
                      size={12}
                      className={m.readByAdmin ? 'text-[#A81932]' : 'text-slate-400'}
                    />
                  </span>
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts */}
      <div className="p-2 bg-white border-t border-[#E0E0E0] flex gap-1.5 overflow-x-auto no-scrollbar">
        {quickQuestions.map((q, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSend(q)}
            className="px-2.5 py-1 bg-[#F8F9FA] border border-[#E0E0E0] hover:bg-slate-100 text-[#222222] text-[10px] font-semibold rounded-full whitespace-nowrap transition-colors cursor-pointer shrink-0"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 bg-white border-t border-[#E0E0E0] flex items-center gap-2"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Ask a question..."
          disabled={isSending}
          className="flex-1 px-3.5 py-2.5 text-xs bg-white border border-[#E0E0E0] rounded-xl text-[#222222] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#A81932] disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!inputText.trim() || isSending}
          className="w-9 h-9 rounded-xl bg-[#A81932] hover:bg-[#8F152A] text-white flex items-center justify-center font-bold transition-transform active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs shrink-0"
          title="Send message"
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );
};

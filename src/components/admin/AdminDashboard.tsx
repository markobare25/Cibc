import React, { useState, useEffect, useRef } from 'react';
import {
  adminApi,
  ClientUser,
  ApiBalanceTransaction,
  chatApi,
  SupportChatMessage,
  SupportChatSession,
} from '../../services/api';
import { playMessageNotificationSound } from '../../utils/sound';
import { ExnessLogo } from '../common/ExnessLogo';
import {
  Shield,
  Lock,
  Mail,
  Search,
  DollarSign,
  RefreshCw,
  LogOut,
  Calendar,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ExternalLink,
  TrendingUp,
  History,
  X,
  Building2,
  Users,
  MessageSquare,
  Send,
  Headphones,
  Sparkles,
  CheckCheck,
  CircleDot,
  User,
  Clock,
  CreditCard,
} from 'lucide-react';

interface AdminDashboardProps {
  onBackToApp: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBackToApp }) => {
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [adminEmailInput, setAdminEmailInput] = useState<string>('');
  const [adminPasswordInput, setAdminPasswordInput] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Dashboard Data State
  const [clients, setClients] = useState<ClientUser[]>([]);
  const [transactions, setTransactions] = useState<ApiBalanceTransaction[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isLoadingClients, setIsLoadingClients] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Selected Client for Balance Management
  const [selectedClient, setSelectedClient] = useState<ClientUser | null>(null);
  const [balanceAction, setBalanceAction] = useState<'add' | 'set'>('add');
  const [balanceAmount, setBalanceAmount] = useState<string>('500');
  const [balanceNote, setBalanceNote] = useState<string>('Admin Balance Credit');
  const [isUpdatingBalance, setIsUpdatingBalance] = useState<boolean>(false);
  const [activeViewTab, setActiveViewTab] = useState<'clients' | 'audit' | 'chat'>('clients');

  // Support Chat State
  const [chatSessions, setChatSessions] = useState<SupportChatSession[]>([]);
  const [selectedChatSession, setSelectedChatSession] = useState<SupportChatSession | null>(null);
  const [chatMessages, setChatMessages] = useState<SupportChatMessage[]>([]);
  const [adminReplyText, setAdminReplyText] = useState<string>('');
  const [isSendingReply, setIsSendingReply] = useState<boolean>(false);
  const [chatSearch, setChatSearch] = useState<string>('');
  const [isLoadingChatMessages, setIsLoadingChatMessages] = useState<boolean>(false);

  const selectedChatSessionRef = useRef<SupportChatSession | null>(null);
  selectedChatSessionRef.current = selectedChatSession;
  const chatMessagesEndRef = useRef<HTMLDivElement>(null);

  const scrollChatToBottom = (behavior: ScrollBehavior = 'smooth') => {
    chatMessagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    checkAdminSession();
  }, []);

  const checkAdminSession = async () => {
    try {
      await adminApi.getMe();
      setIsAdminAuthenticated(true);
      loadClientsData();
      loadTransactionsData();
      loadChatSessions();
    } catch {
      setIsAdminAuthenticated(false);
    }
  };

  // Real-time WebSocket connection for Admin Support Desk
  useEffect(() => {
    if (!isAdminAuthenticated) return;

    loadChatSessions();

    const cleanupWs = chatApi.createSocketConnection({
      role: 'admin',
      onMessage: (data) => {
        if (data.type === 'SESSIONS_SNAPSHOT' && Array.isArray(data.sessions)) {
          setChatSessions(data.sessions);
        } else if (data.type === 'SESSION_UPDATED' && data.session) {
          setChatSessions((prev) => {
            const idx = prev.findIndex((s) => s.clientId === data.session.clientId);
            if (idx !== -1) {
              const updated = [...prev];
              updated[idx] = data.session;
              return updated.sort((a, b) => b.lastMessageAt - a.lastMessageAt);
            }
            return [data.session, ...prev];
          });
        } else if (data.type === 'NEW_MESSAGE' && data.message) {
          const newMsg: SupportChatMessage = data.message;

          // If current conversation is open for this client, append message
          if (selectedChatSessionRef.current?.clientId === newMsg.clientId) {
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === newMsg.id)) return prev;
              return [...prev, newMsg];
            });
            chatApi.markRead(newMsg.clientId, 'admin');
            setTimeout(() => scrollChatToBottom(), 50);
          }

          // Update sessions list
          if (data.session) {
            setChatSessions((prev) => {
              const idx = prev.findIndex((s) => s.clientId === data.session.clientId);
              if (idx !== -1) {
                const updated = [...prev];
                updated[idx] = data.session;
                return updated.sort((a, b) => b.lastMessageAt - a.lastMessageAt);
              }
              return [data.session, ...prev];
            });
          }

          // If incoming message from a client, play institutional alert chime!
          if (newMsg.sender === 'client') {
            playMessageNotificationSound();
          }
        }
      },
    });

    return () => {
      cleanupWs();
    };
  }, [isAdminAuthenticated]);

  const loadChatSessions = async () => {
    try {
      const sessions = await chatApi.getSessions();
      setChatSessions(sessions);
    } catch (err) {
      console.error('Failed to load chat sessions:', err);
    }
  };

  const handleSelectChatSession = async (session: SupportChatSession) => {
    setSelectedChatSession(session);
    selectedChatSessionRef.current = session;
    setIsLoadingChatMessages(true);
    try {
      const messages = await chatApi.getMessages(session.clientId);
      setChatMessages(messages);
      await chatApi.markRead(session.clientId, 'admin');
      // Decrement unread count locally for instant UI update
      setChatSessions((prev) =>
        prev.map((s) => (s.clientId === session.clientId ? { ...s, unreadCountAdmin: 0 } : s))
      );
      setTimeout(() => scrollChatToBottom('auto'), 50);
    } catch (err) {
      console.error('Failed to load chat messages:', err);
    } finally {
      setIsLoadingChatMessages(false);
    }
  };

  const handleSendAdminReply = async (e?: React.FormEvent, presetText?: string) => {
    if (e) e.preventDefault();
    const replyToSend = (presetText !== undefined ? presetText : adminReplyText).trim();
    if (!selectedChatSession || !replyToSend || isSendingReply) return;

    if (!presetText) setAdminReplyText('');
    setIsSendingReply(true);

    const now = Date.now();
    const optimisticMsg: SupportChatMessage = {
      id: `admin-temp-${now}`,
      clientId: selectedChatSession.clientId,
      clientName: selectedChatSession.clientName,
      accountNumber: selectedChatSession.accountNumber,
      sender: 'admin',
      senderName: 'CIBCMARKETS Support Desk',
      text: replyToSend,
      timestamp: new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      readByClient: false,
      readByAdmin: true,
      createdAt: now,
    };

    setChatMessages((prev) => [...prev, optimisticMsg]);
    setTimeout(() => scrollChatToBottom(), 20);

    try {
      const res = await chatApi.sendMessage({
        clientId: selectedChatSession.clientId,
        clientName: selectedChatSession.clientName,
        accountNumber: selectedChatSession.accountNumber,
        sender: 'admin',
        senderName: 'CIBCMARKETS Support Desk',
        text: replyToSend,
      });

      if (res.success && res.message) {
        setChatMessages((prev) =>
          prev.map((m) => (m.id === optimisticMsg.id ? res.message! : m))
        );
      }
    } catch (err) {
      console.error('Failed to send admin reply:', err);
    } finally {
      setIsSendingReply(false);
      setTimeout(() => scrollChatToBottom(), 50);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    try {
      await adminApi.login({
        email: adminEmailInput,
        password: adminPasswordInput,
      });
      setIsAdminAuthenticated(true);
      setAdminPasswordInput('');
      await loadClientsData();
      await loadTransactionsData();
    } catch (err: any) {
      setLoginError(err.message || 'Authentication failed. Please check administrator credentials.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleAdminLogout = () => {
    adminApi.logout();
    setIsAdminAuthenticated(false);
    setSelectedClient(null);
    setAdminPasswordInput('');
  };

  const loadClientsData = async (search = '') => {
    setIsLoadingClients(true);
    try {
      const res = await adminApi.getClients(search);
      setClients(res.clients || []);
    } catch (err: any) {
      console.error('Failed to load clients', err);
    } finally {
      setIsLoadingClients(false);
    }
  };

  const loadTransactionsData = async () => {
    try {
      const res = await adminApi.getTransactions();
      setTransactions(res.transactions || []);
    } catch (err: any) {
      console.error('Failed to load transactions', err);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadClientsData(searchTerm);
  };

  const handleSelectClient = (client: ClientUser) => {
    setSelectedClient(client);
    setBalanceAction('add');
    setBalanceAmount('500');
    setBalanceNote(`Account Credit - Ref #${Date.now().toString().slice(-4)}`);
  };

  const handleSaveBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;

    const numAmount = parseFloat(balanceAmount);
    if (isNaN(numAmount) || (balanceAction === 'set' && numAmount < 0) || (balanceAction === 'add' && numAmount === 0)) {
      setStatusMessage({ text: 'Please enter a valid numeric amount.', type: 'error' });
      return;
    }

    setIsUpdatingBalance(true);
    setStatusMessage(null);

    try {
      const res = await adminApi.updateClientBalance(selectedClient.id, {
        action: balanceAction,
        amount: numAmount,
        note: balanceNote,
      });

      setClients((prev) =>
        prev.map((c) => (c.id === selectedClient.id ? { ...c, balance: res.newBalance } : c))
      );
      setSelectedClient((prev) => (prev ? { ...prev, balance: res.newBalance } : null));

      setStatusMessage({
        text: `Success! Balance for ${selectedClient.fullName} has been updated to $${res.newBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD and saved permanently to the database.`,
        type: 'success',
      });

      loadTransactionsData();
    } catch (err: any) {
      setStatusMessage({
        text: err.message || 'Failed to update balance on backend.',
        type: 'error',
      });
    } finally {
      setIsUpdatingBalance(false);
    }
  };

  const totalBalanceManaged = clients.reduce((acc, c) => acc + (c.balance || 0), 0);
  const filteredClients = clients.filter(
    (c) =>
      c.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone.includes(searchTerm) ||
      c.accountNumber.includes(searchTerm)
  );

  // LOGIN SCREEN
  if (!isAdminAuthenticated) {
    return (
      <div className="min-h-screen bg-[#0E1318] text-slate-100 flex flex-col justify-between p-4 sm:p-8 select-none">
        <div className="max-w-md w-full mx-auto flex items-center justify-between py-4">
          <div className="flex items-center gap-2.5">
            <ExnessLogo size="md" />
            <span className="text-xl font-black tracking-tight text-white uppercase">
              CIBC<span className="text-[#A81932]">MARKETS</span>
            </span>
          </div>

          <button
            onClick={onBackToApp}
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1 transition-colors px-2.5 py-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <span>Client Platform</span>
            <ExternalLink size={13} />
          </button>
        </div>

        <div className="max-w-md w-full mx-auto my-auto bg-[#171D25] border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 text-[#A81932] flex items-center justify-center">
              <Shield size={24} />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-red-500/10 text-red-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                Restricted Access
              </div>
              <h1 className="text-xl font-bold text-white tracking-tight">Institutional Admin Portal</h1>
            </div>
          </div>

          <p className="text-xs text-slate-400 mb-6 leading-relaxed">
            Authorization is restricted to compliance and account administrators. Authenticate with your administrator credentials to access the client registry.
          </p>

          {loginError && (
            <div className="mb-5 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-start gap-2.5">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-400" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Administrator Email
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  required
                  className="w-full px-4 py-3 pl-10 bg-[#0E1318] border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#A81932] focus:border-transparent font-mono"
                  placeholder="admin@example.com"
                />
                <Mail size={16} className="absolute left-3.5 top-3.5 text-slate-500" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Administrator Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  required
                  className="w-full px-4 py-3 pl-10 pr-10 bg-[#0E1318] border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#A81932] focus:border-transparent"
                  placeholder="••••••••••••••••"
                />
                <Lock size={16} className="absolute left-3.5 top-3.5 text-slate-500" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3.5 text-slate-500 hover:text-slate-300 cursor-pointer"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-extrabold text-sm rounded-xl shadow-lg transition-transform active:scale-[0.99] flex items-center justify-center gap-2 mt-4 cursor-pointer disabled:opacity-50"
            >
              {loginLoading ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Verifying Authorization...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Admin Console</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-800/80 text-center">
            <button
              onClick={onBackToApp}
              className="text-xs text-slate-400 hover:text-[#A81932] font-medium cursor-pointer"
            >
              ← Return to Client Trading Platform
            </button>
          </div>
        </div>

        <div className="max-w-md w-full mx-auto text-center py-4 text-[11px] text-slate-500">
          CIBCMARKETS Global Operations & Trading Settlement Node
        </div>
      </div>
    );
  }

  // AUTHENTICATED ADMIN DASHBOARD
  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#222222] select-none pb-20">
      {/* Top Admin Header */}
      <header className="bg-[#A81932] text-white border-b border-[#8F152A] sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ExnessLogo size="md" variant="white" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-black tracking-tight text-white uppercase">CIBCMARKETS</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-white text-[#A81932]">
                  ADMIN CONSOLE
                </span>
              </div>
              <div className="text-[11px] text-white/80 font-mono flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse"></span>
                <span>Active Admin Node</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onBackToApp}
              className="px-3 py-1.5 bg-black/20 hover:bg-black/30 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ExternalLink size={14} />
              <span className="hidden sm:inline">View Trading App</span>
            </button>
            <button
              onClick={handleAdminLogout}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* KPI Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-[#E0E0E0] shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
              <span>REGISTERED CLIENTS</span>
              <Users size={18} className="text-[#A81932]" />
            </div>
            <div className="text-2xl font-black text-[#222222] tabular-nums">
              {clients.length}
            </div>
            <div className="text-[11px] text-emerald-600 font-medium mt-1">
              Active verified client accounts
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-[#E0E0E0] shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
              <span>TOTAL CLIENT BALANCES</span>
              <DollarSign size={18} className="text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-[#222222] tabular-nums">
              ${totalBalanceManaged.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1">
              Stored in backend database
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-[#E0E0E0] shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
              <span>AVERAGE CLIENT BALANCE</span>
              <TrendingUp size={18} className="text-[#A81932]" />
            </div>
            <div className="text-2xl font-black text-[#222222] tabular-nums">
              ${clients.length ? (totalBalanceManaged / clients.length).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1">
              Tier-1 segregated funds
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-[#E0E0E0] shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-2">
              <span>BACKEND DATABASE</span>
              <Building2 size={18} className="text-[#A81932]" />
            </div>
            <div className="text-base font-bold text-[#222222] flex items-center gap-1.5 mt-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              <span>Persistent & Live</span>
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-1">
              Instant multi-device sync
            </div>
          </div>
        </div>

        {/* Global Status Message Toast */}
        {statusMessage && (
          <div
            className={`p-4 rounded-xl flex items-center justify-between gap-3 text-xs font-semibold shadow-xs ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border border-rose-200 text-[#A81932]'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusMessage.type === 'success' ? (
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle size={18} className="text-[#A81932] shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <X size={16} />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E0E0E0] pb-3">
          <button
            onClick={() => setActiveViewTab('clients')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeViewTab === 'clients'
                ? 'bg-[#A81932] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:text-[#222222] border border-[#E0E0E0]'
            }`}
          >
            Registered Clients Directory ({clients.length})
          </button>
          <button
            onClick={() => setActiveViewTab('audit')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeViewTab === 'audit'
                ? 'bg-[#A81932] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:text-[#222222] border border-[#E0E0E0]'
            }`}
          >
            Audit & Balance Transactions ({transactions.length})
          </button>
          <button
            onClick={() => {
              setActiveViewTab('chat');
              loadChatSessions();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeViewTab === 'chat'
                ? 'bg-[#A81932] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:text-[#222222] border border-[#E0E0E0]'
            }`}
          >
            <MessageSquare size={14} />
            <span>Live Chat / Support Tickets</span>
            {chatSessions.reduce((acc, s) => acc + (s.unreadCountAdmin || 0), 0) > 0 && (
              <span className="px-1.5 py-0.5 bg-amber-400 text-slate-900 rounded-full text-[10px] font-black animate-pulse">
                {chatSessions.reduce((acc, s) => acc + (s.unreadCountAdmin || 0), 0)} new
              </span>
            )}
          </button>
        </div>

        {/* VIEW 1: CLIENTS DIRECTORY */}
        {activeViewTab === 'clients' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-[#E0E0E0] shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
              <form onSubmit={handleSearchSubmit} className="relative w-full sm:max-w-md">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by full name, email, or phone number..."
                  className="w-full pl-10 pr-10 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-xs text-[#222222] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#A81932]"
                />
                <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      loadClientsData('');
                    }}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </form>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <span className="text-xs text-slate-500 font-medium">
                  Showing <strong className="text-[#222222]">{filteredClients.length}</strong> clients
                </span>
                <button
                  onClick={() => loadClientsData(searchTerm)}
                  disabled={isLoadingClients}
                  className="p-2.5 rounded-xl border border-[#E0E0E0] text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Refresh Client List"
                >
                  <RefreshCw size={15} className={isLoadingClients ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>

            {/* Clients Table Card */}
            <div className="bg-white rounded-2xl border border-[#E0E0E0] shadow-2xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8F9FA] border-b border-[#E0E0E0] text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3.5 px-4">Client Name</th>
                      <th className="py-3.5 px-4">Email</th>
                      <th className="py-3.5 px-4">Phone Number</th>
                      <th className="py-3.5 px-4">Registration Date</th>
                      <th className="py-3.5 px-4 text-right">Account Balance</th>
                      <th className="py-3.5 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E0E0] text-xs">
                    {filteredClients.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          No registered clients found matching your search.
                        </td>
                      </tr>
                    ) : (
                      filteredClients.map((client) => {
                        const isSelected = selectedClient?.id === client.id;
                        return (
                          <tr
                            key={client.id}
                            className={`hover:bg-red-50/20 transition-colors ${
                              isSelected ? 'bg-red-50/50 font-medium' : ''
                            }`}
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-[#A81932] text-white font-black text-xs flex items-center justify-center shrink-0">
                                  {client.fullName.slice(0, 2).toUpperCase()}
                                </div>
                                <div>
                                  <div className="font-bold text-[#222222] flex items-center gap-1.5">
                                    <span>{client.fullName}</span>
                                    {client.isVerified && (
                                      <CheckCircle2 size={13} className="text-emerald-500" />
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-400 font-mono">
                                    Acc #{client.accountNumber} · {client.country}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 font-mono text-slate-700">
                              {client.email}
                            </td>

                            <td className="py-3.5 px-4 font-mono text-slate-700">
                              {client.phone}
                            </td>

                            <td className="py-3.5 px-4 text-slate-600">
                              <div className="flex items-center gap-1.5">
                                <Calendar size={13} className="text-slate-400" />
                                <span>{client.registrationDate}</span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div className="font-extrabold text-[#222222] tabular-nums text-sm">
                                ${client.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                <span className="text-[10px] font-normal text-slate-400 ml-1">USD</span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-center">
                              <button
                                onClick={() => handleSelectClient(client)}
                                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all shadow-2xs cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#222222] text-white'
                                    : 'bg-[#A81932] hover:bg-[#8F152A] text-white active:scale-95'
                                }`}
                              >
                                {isSelected ? 'Managing' : 'Add Balance'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: AUDIT LOG */}
        {activeViewTab === 'audit' && (
          <div className="bg-white rounded-2xl border border-[#E0E0E0] shadow-2xs overflow-hidden p-5">
            <h3 className="text-sm font-bold text-[#222222] mb-4 flex items-center gap-2">
              <History size={18} className="text-[#A81932]" />
              <span>Balance Change Audit History</span>
            </h3>

            {transactions.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">
                No balance adjustments recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8F9FA] border-b border-[#E0E0E0] text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-2.5 px-3">Date & Time</th>
                      <th className="py-2.5 px-3">Client Email</th>
                      <th className="py-2.5 px-3">Adjustment Type</th>
                      <th className="py-2.5 px-3 text-right">Previous</th>
                      <th className="py-2.5 px-3 text-right">New Balance</th>
                      <th className="py-2.5 px-3">Note / Reference</th>
                      <th className="py-2.5 px-3">Admin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E0E0]">
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50 font-mono">
                        <td className="py-2.5 px-3 text-slate-500">{tx.timestamp}</td>
                        <td className="py-2.5 px-3 font-semibold text-[#222222]">{tx.clientEmail}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              tx.newBalance >= tx.previousBalance
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {tx.type} (+${tx.amount.toLocaleString()})
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-500 tabular-nums">
                          ${tx.previousBalance.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#222222] tabular-nums">
                          ${tx.newBalance.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 font-sans">{tx.note}</td>
                        <td className="py-2.5 px-3 text-slate-400 text-[10px]">{tx.performedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* VIEW 3: LIVE CHAT / SUPPORT TICKETS */}
        {activeViewTab === 'chat' && (
          <div className="bg-white rounded-2xl border border-[#E0E0E0] shadow-sm overflow-hidden flex flex-col md:flex-row h-[700px]">
            {/* Left Panel: Active Client Sessions */}
            <div className="w-full md:w-80 lg:w-96 border-b md:border-b-0 md:border-r border-[#E0E0E0] flex flex-col bg-[#FAFBFD]">
              <div className="p-3.5 border-b border-[#E0E0E0] space-y-2 bg-white">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Headphones size={18} className="text-[#A81932]" />
                    <h3 className="font-bold text-xs text-[#222222] uppercase tracking-wider">
                      Client Support Queue
                    </h3>
                  </div>
                  <button
                    onClick={loadChatSessions}
                    className="p-1 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-black transition-colors cursor-pointer"
                    title="Refresh sessions"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>

                <div className="relative">
                  <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={chatSearch}
                    onChange={(e) => setChatSearch(e.target.value)}
                    placeholder="Filter clients or accounts..."
                    className="w-full pl-8 pr-3 py-1.5 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl text-xs text-[#222222] placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#A81932]"
                  />
                </div>
              </div>

              {/* Sessions List */}
              <div className="flex-1 overflow-y-auto divide-y divide-[#EAEAEA]">
                {(() => {
                  const filtered = chatSessions.filter(
                    (s) =>
                      s.clientName?.toLowerCase().includes(chatSearch.toLowerCase()) ||
                      s.clientEmail?.toLowerCase().includes(chatSearch.toLowerCase()) ||
                      s.accountNumber?.includes(chatSearch)
                  );

                  if (filtered.length === 0) {
                    return (
                      <div className="p-6 text-center space-y-3">
                        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                          <MessageSquare size={22} />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-600">No active chat sessions</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            When clients message via the trading support desk, conversations will appear here in real time.
                          </p>
                        </div>

                        {/* Optional quick start with any existing registered client */}
                        {clients.length > 0 && (
                          <div className="pt-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                              Initiate with Client
                            </span>
                            <div className="max-h-40 overflow-y-auto space-y-1 text-left">
                              {clients.slice(0, 5).map((c) => (
                                <button
                                  key={c.id}
                                  onClick={() =>
                                    handleSelectChatSession({
                                      clientId: c.id,
                                      clientName: c.fullName,
                                      clientEmail: c.email,
                                      accountNumber: c.accountNumber,
                                      lastMessage: 'Conversation initialized by Institutional Desk',
                                      lastMessageSender: 'admin',
                                      lastMessageTimestamp: 'Just now',
                                      lastMessageAt: Date.now(),
                                      unreadCountAdmin: 0,
                                      unreadCountClient: 0,
                                      status: 'active',
                                    })
                                  }
                                  className="w-full p-2 bg-white hover:bg-slate-50 border border-[#E0E0E0] rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer"
                                >
                                  <div className="truncate pr-2">
                                    <div className="font-bold text-[#222222] truncate">{c.fullName}</div>
                                    <div className="text-[10px] text-slate-400 font-mono">#{c.accountNumber}</div>
                                  </div>
                                  <span className="text-[10px] font-bold text-[#A81932] shrink-0">Open</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  }

                  return filtered.map((session) => {
                    const isSelected = selectedChatSession?.clientId === session.clientId;
                    const hasUnread = (session.unreadCountAdmin || 0) > 0;

                    return (
                      <button
                        key={session.clientId}
                        onClick={() => handleSelectChatSession(session)}
                        className={`w-full p-3.5 text-left transition-all cursor-pointer flex items-start gap-3 ${
                          isSelected
                            ? 'bg-red-50/70 border-l-4 border-l-[#A81932]'
                            : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            isSelected
                              ? 'bg-[#A81932] text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {session.clientName.slice(0, 2).toUpperCase()}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="font-bold text-xs text-[#222222] truncate">
                              {session.clientName}
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0 font-medium ml-2">
                              {session.lastMessageTimestamp}
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-500 font-mono truncate mb-1">
                            #{session.accountNumber}
                          </div>

                          <div className="flex items-center justify-between gap-1">
                            <p
                              className={`text-[11px] truncate ${
                                hasUnread ? 'font-bold text-[#A81932]' : 'text-slate-500'
                              }`}
                            >
                              {session.lastMessageSender === 'admin' && (
                                <span className="text-slate-400 mr-1">You:</span>
                              )}
                              {session.lastMessage}
                            </p>

                            {hasUnread && (
                              <span className="px-1.5 py-0.5 bg-[#A81932] text-white rounded-full text-[10px] font-black shrink-0 animate-pulse">
                                {session.unreadCountAdmin}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  });
                })()}
              </div>
            </div>

            {/* Right Panel: Live Message History & Two-Way Admin Reply */}
            <div className="flex-1 flex flex-col bg-white">
              {!selectedChatSession ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3 bg-[#FAFBFD]">
                  <div className="w-16 h-16 rounded-full bg-red-100 text-[#A81932] flex items-center justify-center">
                    <Headphones size={32} />
                  </div>
                  <div className="max-w-sm">
                    <h4 className="text-base font-bold text-[#222222]">Live Support Desk Active</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Select a client session from the left queue to view real-time message history and reply directly to their widget.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-full font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Real-Time WebSocket Stream Connected</span>
                  </div>
                </div>
              ) : (
                <>
                  {/* Active Chat Client Header */}
                  <div className="p-3.5 px-5 border-b border-[#E0E0E0] flex items-center justify-between bg-white shadow-2xs">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#A81932] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                        {selectedChatSession.clientName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-sm text-[#222222]">
                            {selectedChatSession.clientName}
                          </h4>
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-mono font-bold">
                            #{selectedChatSession.accountNumber}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2">
                          <span>{selectedChatSession.clientEmail}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Live in Widget
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          const client = clients.find((c) => c.id === selectedChatSession.clientId);
                          if (client) {
                            handleSelectClient(client);
                          } else {
                            setStatusMessage({ text: 'Client record located in chat store.', type: 'success' });
                          }
                        }}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Adjust client balance"
                      >
                        <CreditCard size={13} />
                        <span className="hidden sm:inline">Credit Account</span>
                      </button>
                    </div>
                  </div>

                  {/* Messages Stream */}
                  <div className="flex-1 p-4 md:p-6 overflow-y-auto space-y-3 bg-[#F8F9FA]">
                    {isLoadingChatMessages ? (
                      <div className="flex items-center justify-center py-20 text-xs text-slate-400 gap-2">
                        <RefreshCw size={16} className="animate-spin text-[#A81932]" />
                        <span>Loading conversation history...</span>
                      </div>
                    ) : chatMessages.length === 0 ? (
                      <div className="text-center py-16 text-slate-400 text-xs">
                        No previous messages in this thread. Type below to send the first message to this client.
                      </div>
                    ) : (
                      chatMessages.map((msg) => {
                        const isAdmin = msg.sender === 'admin';

                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'} animate-fadeIn`}
                          >
                            <div className="flex items-center gap-1.5 mb-1 px-1">
                              <span className="text-[10px] font-bold text-slate-500">
                                {isAdmin ? 'CIBCMARKETS Support (You)' : msg.clientName}
                              </span>
                              <span className="text-[9px] text-slate-400">{msg.timestamp}</span>
                            </div>

                            <div
                              className={`max-w-[75%] p-3.5 rounded-2xl text-xs leading-relaxed shadow-2xs break-words ${
                                isAdmin
                                  ? 'bg-[#A81932] text-white rounded-br-xs font-medium'
                                  : 'bg-white border border-[#E0E0E0] text-[#222222] rounded-bl-xs font-normal'
                              }`}
                            >
                              {msg.text}
                            </div>

                            <div className="flex items-center gap-1 text-[9px] text-slate-400 mt-1 px-1">
                              {isAdmin && (
                                <span className="flex items-center gap-0.5 text-slate-400">
                                  <span>Delivered</span>
                                  <CheckCheck size={12} className={msg.readByClient ? 'text-emerald-500' : 'text-slate-400'} />
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatMessagesEndRef} />
                  </div>

                  {/* Quick Preset Replies */}
                  <div className="px-4 py-2 bg-white border-t border-[#EAEAEA] flex gap-1.5 overflow-x-auto no-scrollbar">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 self-center mr-1">
                      Quick Responses:
                    </span>
                    {[
                      'Your request is being reviewed by our institutional team.',
                      'Identity verification has been approved successfully.',
                      'Your deposit has been verified and added to your balance.',
                      'Please verify your wallet address and try again.',
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSendAdminReply(undefined, preset)}
                        className="px-2.5 py-1 bg-[#F8F9FA] hover:bg-red-50 border border-[#E0E0E0] hover:border-[#A81932] text-[#222222] text-[10px] font-medium rounded-full whitespace-nowrap transition-colors cursor-pointer shrink-0"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  {/* Admin Reply Composer Form */}
                  <form
                    onSubmit={(e) => handleSendAdminReply(e)}
                    className="p-3.5 bg-white border-t border-[#E0E0E0] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={adminReplyText}
                      onChange={(e) => setAdminReplyText(e.target.value)}
                      placeholder={`Type an institutional response to ${selectedChatSession.clientName}...`}
                      disabled={isSendingReply}
                      className="flex-1 px-4 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-xs text-[#222222] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#A81932] disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={!adminReplyText.trim() || isSendingReply}
                      className="px-4 py-2.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-extrabold text-xs rounded-xl shadow-xs transition-transform active:scale-95 flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                    >
                      {isSendingReply ? (
                        <>
                          <RefreshCw size={13} className="animate-spin" />
                          <span>Sending...</span>
                        </>
                      ) : (
                        <>
                          <span>Send</span>
                          <Send size={13} />
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}
      </main>

      {/* BALANCE MANAGEMENT MODAL */}
      {selectedClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full space-y-5 shadow-2xl border border-[#E0E0E0]">
            <div className="flex items-center justify-between pb-3 border-b border-[#E0E0E0]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#A81932] text-white font-black text-sm flex items-center justify-center shadow-xs">
                  {selectedClient.fullName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#222222] leading-tight">
                    Update Account Balance
                  </h3>
                  <div className="text-xs text-slate-500 font-mono">
                    {selectedClient.fullName} · {selectedClient.email}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedClient(null)}
                className="p-1.5 text-slate-400 hover:text-black rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 bg-[#F8F9FA] border border-[#E0E0E0] rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Current Database Balance
                </span>
                <span className="text-2xl font-black text-[#222222] tabular-nums tracking-tight">
                  ${selectedClient.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  <span className="text-xs font-normal text-slate-500 ml-1">USD</span>
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-slate-400 block">Account Number</span>
                <span className="text-xs font-mono font-bold text-slate-700">#{selectedClient.accountNumber}</span>
              </div>
            </div>

            <form onSubmit={handleSaveBalance} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                  Balance Action Mode
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#F8F9FA] border border-[#E0E0E0] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setBalanceAction('add')}
                    className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      balanceAction === 'add'
                        ? 'bg-[#A81932] text-white shadow-xs'
                        : 'text-slate-600 hover:text-black'
                    }`}
                  >
                    + Add / Increase Balance
                  </button>
                  <button
                    type="button"
                    onClick={() => setBalanceAction('set')}
                    className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      balanceAction === 'set'
                        ? 'bg-[#A81932] text-white shadow-xs'
                        : 'text-slate-600 hover:text-black'
                    }`}
                  >
                    = Set Exact Balance
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#222222] mb-1.5">
                  {balanceAction === 'add' ? 'Amount to Add (USD)' : 'New Total Balance (USD)'}
                </label>
                <div className="relative">
                  <div className="absolute left-3.5 top-3 text-slate-400 font-bold">$</div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={balanceAmount}
                    onChange={(e) => setBalanceAmount(e.target.value)}
                    required
                    className="w-full pl-8 pr-12 py-2.5 bg-white border border-[#E0E0E0] rounded-xl text-base font-bold text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932] tabular-nums"
                    placeholder="500.00"
                  />
                  <div className="absolute right-3.5 top-3 text-xs font-semibold text-slate-400">USD</div>
                </div>

                {balanceAction === 'add' && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {['100', '500', '1000', '5000', '10000'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setBalanceAmount(preset)}
                        className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 hover:bg-[#A81932] hover:text-white text-slate-800 transition-colors cursor-pointer"
                      >
                        +${Number(preset).toLocaleString()}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs flex items-center justify-between">
                <span className="text-[#A81932] font-semibold">Resulting New Balance:</span>
                <span className="text-base font-extrabold text-[#A81932] tabular-nums">
                  $
                  {(
                    balanceAction === 'add'
                      ? selectedClient.balance + (parseFloat(balanceAmount) || 0)
                      : parseFloat(balanceAmount) || 0
                  ).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                  USD
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#222222] mb-1">
                  Transaction Note / Audit Reference
                </label>
                <input
                  type="text"
                  value={balanceNote}
                  onChange={(e) => setBalanceNote(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E0E0E0] rounded-xl text-xs text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
                  placeholder="e.g. Deposit match bonus, wire transfer credit"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedClient(null)}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingBalance}
                  className="flex-1 py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-extrabold text-xs rounded-xl shadow-xs transition-transform active:scale-95 flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isUpdatingBalance ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      <span>Saving to Database...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      <span>Save Balance to Database</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { useTrading } from '../../context/TradingContext';
import {
  X,
  HelpCircle,
  CheckCircle2,
} from 'lucide-react';

export const SupportTicketModal: React.FC = () => {
  const {
    isTicketModalOpen,
    setIsTicketModalOpen,
    tickets,
    createTicket,
    addTicketMessage,
  } = useTrading();

  const [view, setView] = useState<'create' | 'list'>('create');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(tickets[0]?.id || null);
  const [category, setCategory] = useState('Trading Platform');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [replyText, setReplyText] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isTicketModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !message) return;
    createTicket(subject, category, message);
    setIsSuccess(true);
    setTimeout(() => {
      setIsSuccess(false);
      setView('list');
      setSubject('');
      setMessage('');
    }, 1200);
  };

  const handleSendReply = (ticketId: string) => {
    if (!replyText.trim()) return;
    addTicketMessage(ticketId, replyText);
    setReplyText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-fadeIn">
      <div className="bg-white rounded-3xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E0E0E0] space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-[#E0E0E0]">
          <div className="flex items-center gap-2">
            <HelpCircle size={20} className="text-[#A81932]" />
            <h3 className="text-base font-bold text-[#222222]">Support Hub & Inquiries</h3>
          </div>
          <button
            onClick={() => setIsTicketModalOpen(false)}
            className="p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-black cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Toggle */}
        <div className="flex bg-[#F8F9FA] p-1 rounded-xl text-xs font-bold border border-[#E0E0E0]">
          <button
            onClick={() => setView('create')}
            className={`flex-1 py-1.5 rounded-lg transition-colors cursor-pointer ${
              view === 'create' ? 'bg-white text-[#A81932] shadow-2xs' : 'text-slate-500'
            }`}
          >
            Open New Ticket
          </button>
          <button
            onClick={() => setView('list')}
            className={`flex-1 py-1.5 rounded-lg transition-colors cursor-pointer ${
              view === 'list' ? 'bg-white text-[#A81932] shadow-2xs' : 'text-slate-500'
            }`}
          >
            My Tickets ({tickets.length})
          </button>
        </div>

        {view === 'create' ? (
          isSuccess ? (
            <div className="py-8 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 size={28} />
              </div>
              <h4 className="text-sm font-bold text-[#222222]">Ticket Submitted</h4>
              <p className="text-xs text-slate-500">
                Ticket logged. An institutional compliance officer will review it shortly.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#222222] block mb-1">Inquiry Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E0E0E0] rounded-xl font-medium text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
                >
                  <option value="Trading Platform">Trading Platform & MT5</option>
                  <option value="Deposits & Withdrawals">Deposits & Withdrawals</option>
                  <option value="Account Verification">Account Verification / KYC</option>
                  <option value="Leverage & Spreads">Dynamic Leverage & Spreads</option>
                  <option value="Suggest a Feature">Suggest a Feature</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-[#222222] block mb-1">Subject</label>
                <input
                  type="text"
                  required
                  placeholder="Summary of your question or issue..."
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E0E0E0] rounded-xl text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
                />
              </div>

              <div>
                <label className="font-semibold text-[#222222] block mb-1">Detailed Description</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Provide as much detail as possible to help us resolve quickly..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E0E0E0] rounded-xl text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Submit Request
              </button>
            </form>
          )
        ) : (
          /* List & Thread View */
          <div className="space-y-3">
            {tickets.map((t) => (
              <div
                key={t.id}
                onClick={() => setSelectedTicketId(t.id)}
                className={`p-3.5 rounded-2xl border text-xs cursor-pointer transition-all ${
                  selectedTicketId === t.id
                    ? 'border-[#A81932] bg-[#F8F9FA] shadow-2xs'
                    : 'border-[#E0E0E0] hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-[#222222]">{t.id} · {t.category}</span>
                  <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                    {t.status}
                  </span>
                </div>
                <div className="font-semibold text-slate-800">{t.subject}</div>
                <div className="text-[10px] text-slate-400 mt-1">{t.createdAt}</div>

                {/* Expanded Thread if selected */}
                {selectedTicketId === t.id && (
                  <div className="mt-3 pt-3 border-t border-[#E0E0E0] space-y-2" onClick={(e) => e.stopPropagation()}>
                    <div className="space-y-2">
                      {t.messages.map((m, idx) => (
                        <div
                          key={idx}
                          className={`p-2.5 rounded-xl ${
                            m.sender === 'user' ? 'bg-slate-100 text-[#222222]' : 'bg-rose-50 text-[#222222] border border-rose-200'
                          }`}
                        >
                          <div className="flex justify-between text-[10px] text-slate-500 mb-0.5">
                            <span className="font-bold capitalize">{m.sender}</span>
                            <span>{m.time}</span>
                          </div>
                          <p className="text-xs leading-relaxed">{m.text}</p>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2 pt-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Add a reply..."
                        className="flex-1 px-3 py-1.5 bg-white border border-[#E0E0E0] rounded-xl text-xs text-[#222222] focus:outline-none focus:ring-2 focus:ring-[#A81932]"
                      />
                      <button
                        onClick={() => handleSendReply(t.id)}
                        className="px-3 py-1.5 bg-[#A81932] hover:bg-[#8F152A] text-white font-bold text-xs rounded-xl cursor-pointer"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

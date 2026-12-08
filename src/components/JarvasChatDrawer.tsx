import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, X, MessageSquare } from 'lucide-react';
import { SidebarTab } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface JarvasChatDrawerProps {
  activeTab: SidebarTab;
}

export const JarvasChatDrawer: React.FC<JarvasChatDrawerProps> = ({ activeTab }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'jarvas_welcome',
      role: 'assistant',
      text: 'JARVAS online. Ask me to write a cinema prompt, tune Motion Control 3.0 orientation, or outline an Unreal Engine 5 Story Mode series.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || isSending) return;

    const userMsg: ChatMessage = { id: `u_${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setIsSending(true);

    try {
      const res = await fetch('/api/chat/jarvas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-6),
          activeWorkspace: activeTab,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'JARVAS assistant could not respond.');
      }
      setMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: 'assistant', text: data.reply },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: err?.message || 'Unable to reach JARVAS backend right now.',
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      {/* Floating Toggle Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 px-4 py-2.5 rounded-full bg-[#0d1016] hover:bg-[#141922] border border-emerald-400/40 text-white shadow-2xl flex items-center gap-2 text-xs font-bold transition-all"
          aria-label="Open JARVAS AI Assistant"
        >
          <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#4ade80] to-[#22c55e] text-[#04070a] flex items-center justify-center font-black text-[11px]">
            J
          </span>
          <span>JARVAS AI</span>
          <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
        </button>
      )}

      {/* Drawer Panel */}
      {isOpen && (
        <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-50 w-[min(370px,calc(100vw-2rem))] h-[480px] rounded-2xl bg-[#0b0d12] border border-white/15 shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.08] bg-[#07080c] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4ade80] to-[#22c55e] text-[#04070a] flex items-center justify-center font-black text-xs">
                J
              </span>
              <div>
                <div className="text-xs font-extrabold text-white">JARVAS AI Director</div>
                <div className="text-[10px] font-mono text-emerald-400">Creative Studio Copilot</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center"
              aria-label="Close JARVAS AI"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 p-3.5 overflow-y-auto space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-emerald-500/20 border border-emerald-500/35 text-white'
                      : 'bg-[#121620] border border-white/[0.08] text-slate-200'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {isSending && (
              <div className="text-[11px] font-mono text-emerald-400">JARVAS is thinking...</div>
            )}
          </div>

          <div className="px-3 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              'Write a 30s UE5 sci-fi scene',
              'Best Motion Control framing tips',
              'Enhance neon dance prompt',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendMessage(chip)}
                className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[10px] text-slate-300 whitespace-nowrap shrink-0"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 border-t border-white/[0.08] bg-[#07080c] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask JARVAS for prompts or direction..."
              className="flex-1 px-3 py-2 text-xs bg-[#0d1016] border border-white/10 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="px-3 py-2 rounded-lg bg-gradient-to-r from-[#4ade80] to-[#22c55e] text-[#04070a] font-bold text-xs disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};

import { useEffect, useRef, useState, FormEvent } from 'react';
import { Send, Trash2, ArrowUpRight, Cpu, Sparkles, User, Play } from 'lucide-react';
import { ChatMessage } from '../types';
import { playChime } from '../utils/audio';

interface CommandLogProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onClearLog: () => void;
  isThinking: boolean;
}

const QUICK_PROMPTS = [
  { text: 'Open Google', category: 'Redirect' },
  { text: 'Open Flipkart', category: 'Redirect' },
  { text: 'Open Amazon', category: 'Redirect' },
  { text: 'Search retro electronics on Amazon', category: 'Search' },
  { text: 'Open YouTube', category: 'Redirect' },
  { text: 'Open GitHub', category: 'Redirect' },
  { text: 'What makes you similar to Gemini?', category: 'Ask' },
];

export default function CommandLog({ messages, onSendMessage, onClearLog, isThinking }: CommandLogProps) {
  const [inputText, setInputText] = useState('');
  const logEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll on new messages
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  const handleQuickPromptClick = (text: string) => {
    playChime('click');
    onSendMessage(text);
  };

  return (
    <div id="command-log" className="flex flex-col h-full glass-panel rounded-[36px] border border-white/60 shadow-xl overflow-hidden">
      
      {/* Title Header with Deco */}
      <div className="px-6 py-4 border-b border-slate-300/30 flex items-center justify-between bg-white/20">
        <div className="flex items-center gap-2">
          <Cpu className="text-purple-500 animate-pulse" size={16} />
          <span className="font-display font-bold text-slate-800 tracking-tight text-sm">SPHERE TRANSMISSION MATRIX</span>
        </div>
        <button
          onClick={() => {
            playChime('stop');
            onClearLog();
          }}
          disabled={messages.length === 0}
          className="p-2 rounded-full text-slate-400 hover:text-pink-500 hover:bg-pink-50/60 disabled:opacity-30 disabled:hover:bg-transparent transition cursor-pointer"
          title="Reset conversation logs"
        >
          <Trash2 size={16} />
        </button>
      </div>

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4 min-h-0">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-cyan-100/60 border border-cyan-200/50 flex items-center justify-center text-cyan-600 shadow-inner">
              <Sparkles size={20} className="animate-pulse" />
            </div>
            <div>
              <p className="font-display font-semibold text-slate-700 text-sm">No transmissions detected yet</p>
              <p className="font-mono text-[11px] text-slate-400 max-w-xs mx-auto mt-1 leading-relaxed">
                Connect your microphone and speak to Sphere, or use a quick portal link below to initialize transmission.
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-[85%] ${isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
              >
                {/* Avatar */}
                <div className={`w-8 h-8 rounded-full flex items-center justify-center border shadow-inner shrink-0 ${
                  isUser 
                    ? 'bg-cyan-100 border-cyan-200 text-cyan-700' 
                    : 'bg-purple-100 border-purple-200 text-purple-700'
                }`}>
                  {isUser ? <User size={14} /> : <Cpu size={14} />}
                </div>

                {/* Bubble Container */}
                <div className="space-y-1.5">
                  <div className={`p-4 rounded-3xl text-sm leading-relaxed border shadow-sm ${
                    isUser
                      ? 'bg-cyan-50/60 border-cyan-200/40 text-slate-800 rounded-tr-sm'
                      : 'bg-white/70 border-white/80 text-slate-800 rounded-tl-sm'
                  }`}>
                    {msg.content}

                    {/* Render action button directly in card for beautiful visual feedback */}
                    {msg.action === 'open_url' && msg.url && (
                      <div className="mt-3 pt-3 border-t border-slate-200/40">
                        <a
                          href={msg.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => playChime('success')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-100/80 hover:bg-cyan-200/80 border border-cyan-200 text-xs font-semibold text-cyan-800 transition"
                        >
                          <span>Open gateway Link</span>
                          <ArrowUpRight size={13} />
                        </a>
                      </div>
                    )}
                  </div>
                  
                  {/* Timestamp & role tag */}
                  <div className={`font-mono text-[9px] text-slate-400 flex items-center gap-1.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <span>{isUser ? 'USER_VOICE' : 'SPHERE_CORE'}</span>
                    <span>•</span>
                    <span>{msg.timestamp}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Typing thinking state animation */}
        {isThinking && (
          <div className="flex gap-3 max-w-[85%] mr-auto">
            <div className="w-8 h-8 rounded-full bg-purple-100 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0">
              <Cpu size={14} className="animate-spin" style={{ animationDuration: '3s' }} />
            </div>
            <div className="space-y-1.5">
              <div className="p-4 rounded-3xl text-sm bg-white/70 border border-white/80 rounded-tl-sm shadow-sm flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 rounded-full bg-pink-400 animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
              <div className="font-mono text-[9px] text-slate-400">
                <span>DECRYPTING CHANNELS...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={logEndRef} />
      </div>

      {/* Suggested Command Grid */}
      <div className="px-6 py-4 border-t border-slate-300/20 bg-slate-50/40">
        <span className="font-mono text-[10px] text-slate-400 uppercase tracking-wider block mb-2 font-semibold">Suggested Commands / Portals</span>
        <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto pr-1">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt.text}
              onClick={() => handleQuickPromptClick(prompt.text)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs bg-white/60 hover:bg-white border border-slate-200 hover:border-cyan-300 text-slate-600 hover:text-cyan-800 transition shadow-sm cursor-pointer"
            >
              <Play size={10} className="text-cyan-400 shrink-0" />
              <span className="truncate">{prompt.text}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Input Form Bar */}
      <div className="p-4 border-t border-slate-300/30 bg-white/35">
        <form onSubmit={handleSubmit} className="relative flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type a command or query manually..."
            className="flex-1 px-5 py-3.5 rounded-2xl bg-white/50 focus:bg-white/90 border border-slate-300/50 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100 outline-none transition text-sm font-sans placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={!inputText.trim()}
            className="p-3.5 rounded-2xl bg-cyan-400 hover:bg-cyan-300 active:bg-cyan-500 disabled:opacity-40 text-slate-900 transition flex items-center justify-center shrink-0 shadow-md cursor-pointer disabled:cursor-not-allowed"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}

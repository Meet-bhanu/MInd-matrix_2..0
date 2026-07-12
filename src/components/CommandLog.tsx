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
    <div id="command-log" className="flex flex-col h-full glass-panel border-2 overflow-hidden">
      
      {/* Title Bar */}
      <div className="win2k-titlebar flex items-center justify-between">
        <span className="win2k-titlebar-text">💬 Transmission Log</span>
      </div>

      {/* Toolbar */}
      <div className="border-b-2 border-stone-400 bg-gray-200 px-2 py-1 flex gap-1">
        <button 
          onClick={() => {
            playChime('stop');
            onClearLog();
          }}
          disabled={messages.length === 0}
          className="glass-button px-3 py-1 text-xs disabled:opacity-50"
        >
          Clear
        </button>
        <button className="glass-button px-3 py-1 text-xs">Copy</button>
      </div>

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2 bg-white text-xs font-mono">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center p-4 text-gray-500">
            <div>
              <p className="font-bold mb-1">No transmissions detected yet</p>
              <p className="text-xs">Speak to Sphere or use the commands below</p>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className="mb-1">
                <div className={`font-bold text-xs mb-0.5 ${isUser ? 'text-blue-700' : 'text-green-700'}`}>
                  {isUser ? 'USER' : 'SPHERE'} [{msg.timestamp}]
                </div>
                <div className={`pl-2 border-l-2 ${isUser ? 'border-blue-500 text-blue-900' : 'border-green-500 text-green-900'}`}>
                  {msg.content}
                  
                  {msg.action === 'open_url' && msg.url && (
                    <div className="mt-1 pt-1 border-t border-gray-300">
                      <a
                        href={msg.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => playChime('success')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-600 text-white text-xs hover:bg-blue-800 cursor-pointer"
                      >
                        <span>🔗 Open Link</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Thinking Animation */}
        {isThinking && (
          <div>
            <div className="font-bold text-xs mb-0.5 text-purple-700">
              SPHERE [THINKING...]
            </div>
            <div className="pl-2 border-l-2 border-purple-500 text-purple-900">
              Processing request...
            </div>
          </div>
        )}

        <div ref={logEndRef} />
      </div>

      {/* Quick Commands */}
      <div className="border-t-2 border-stone-400 bg-gray-200 px-2 py-1">
        <div className="text-xs font-bold text-gray-700 mb-1">Quick Commands:</div>
        <div className="flex flex-wrap gap-1">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt.text}
              onClick={() => handleQuickPromptClick(prompt.text)}
              className="glass-button px-2 py-0.5 text-xs"
              title={prompt.text}
            >
              {prompt.text.substring(0, 15)}...
            </button>
          ))}
        </div>
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="border-t-2 border-stone-400 bg-gray-200 p-2 flex gap-1">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Type command..."
          className="flex-1 px-2 py-1 bg-white border-2 border-stone-400 text-xs font-mono outline-none focus:border-blue-600"
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="glass-button px-3 py-1 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}

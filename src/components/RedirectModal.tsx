import { useEffect, useState } from 'react';
import { ExternalLink, Compass, ShieldAlert, ArrowRight, X } from 'lucide-react';
import { playChime } from '../utils/audio';

interface RedirectModalProps {
  url: string;
  onCancel: () => void;
}

export default function RedirectModal({ url, onCancel }: RedirectModalProps) {
  const [countdown, setCountdown] = useState(3);
  const [isBypassed, setIsBypassed] = useState(false);

  // Parse hostname for neat rendering
  let hostname = 'unknown-server';
  try {
    hostname = new URL(url).hostname;
  } catch (e) {
    hostname = url;
  }

  const handleLaunch = () => {
    setIsBypassed(true);
    playChime('success');
    
    // First try opening a new window/tab
    const newWindow = window.open(url, '_blank');
    
    // Fallback: If blocked or failed, redirect the main window
    if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
      window.location.href = url;
    }
    
    onCancel();
  };

  useEffect(() => {
    if (countdown <= 0) {
      if (!isBypassed) {
        handleLaunch();
      }
      return;
    }

    const timer = setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown, isBypassed]);

  return (
    <div id="redirect-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md glass-panel-heavy p-8 rounded-3xl overflow-hidden shadow-2xl border-2 border-white/60">
        
        {/* Iridescent background glow decoration */}
        <div className="absolute -top-12 -left-12 w-48 h-48 rounded-full bg-cyan-300/30 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -right-12 w-48 h-48 rounded-full bg-purple-300/30 blur-2xl pointer-events-none" />

        {/* Closing "X" Button */}
        <button 
          onClick={() => {
            playChime('stop');
            onCancel();
          }}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100/50 text-slate-500 hover:text-slate-800 transition"
          aria-label="Cancel redirect"
        >
          <X size={18} />
        </button>

        {/* Y2K Header Grid Deco */}
        <div className="flex items-center justify-between border-b-2 border-slate-300/40 pb-4 mb-6">
          <div className="flex items-center gap-2">
            <Compass className="text-cyan-500 animate-spin" style={{ animationDuration: '6s' }} size={18} />
            <span className="font-mono text-[10px] tracking-widest text-slate-500 font-bold uppercase">Sphere Core Link</span>
          </div>
          <span className="font-mono text-[10px] bg-cyan-100 text-cyan-700 px-2 py-0.5 rounded border border-cyan-200">OUT-PORT STATUS: ENGAGED</span>
        </div>

        {/* Body content */}
        <div className="text-center relative">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-cyan-100/60 border border-cyan-200/60 shadow-inner mb-4 relative">
            <span className="font-display text-2xl font-bold text-cyan-600 animate-pulse">{countdown}</span>
          </div>

          <h3 className="font-display text-xl font-bold text-slate-800 tracking-tight mb-2">
            Opening external gateway...
          </h3>
          
          <div className="inline-block max-w-full px-4 py-2 bg-slate-100/60 border border-slate-200/60 rounded-xl font-mono text-xs text-slate-600 truncate mb-6">
            {hostname}
          </div>

          <p className="text-xs text-slate-500 leading-relaxed mb-6">
            Sphere has processed your command and is launching a gateway connection. Click the link below if automatic forwarding is restricted by browser security policies.
          </p>

          {/* Action buttons */}
          <div className="flex flex-col gap-2.5">
            <button
              onClick={handleLaunch}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-2xl bg-cyan-400 hover:bg-cyan-300 text-slate-900 font-display font-semibold transition shadow-md shadow-cyan-200/50 hover:shadow-cyan-300/50 hover:-translate-y-0.5"
            >
              <span>GO TO GATEWAY NOW</span>
              <ArrowRight size={16} />
            </button>
            
            <button
              onClick={() => {
                playChime('stop');
                onCancel();
              }}
              className="w-full py-2.5 px-6 rounded-2xl border border-slate-300/40 text-xs font-semibold text-slate-600 hover:bg-slate-100/50 transition"
            >
              Abort Link Redirection
            </button>
          </div>
        </div>

        {/* Footer Y2K scanline decor */}
        <div className="mt-6 pt-4 border-t border-slate-300/20 flex justify-center items-center gap-1.5 font-mono text-[8px] text-slate-400">
          <ShieldAlert size={10} />
          <span>ESTABLISHED PORT TO SECURE EXTERNAL CONTAINER</span>
        </div>
      </div>
    </div>
  );
}

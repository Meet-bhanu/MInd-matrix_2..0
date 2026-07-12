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
    <div id="redirect-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-md glass-panel border-2 overflow-hidden shadow-2xl">
        
        {/* Windows 2000 Title Bar */}
        <div className="win2k-titlebar flex items-center justify-between">
          <span className="win2k-titlebar-text text-sm">🔗 Navigate To Web Site</span>
          <div className="win2k-titlebar-buttons">
            <button 
              onClick={() => {
                playChime('stop');
                onCancel();
              }}
              className="glass-button w-6 h-6 text-xs"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 bg-gray-200 text-xs font-mono">
          
          <div className="mb-4 p-2 bg-white border-2 border-gray-400">
            <div className="font-bold text-gray-700 mb-2">Opening URL:</div>
            <div className="bg-white text-blue-700 break-all text-xs p-2 border border-gray-300">
              {url}
            </div>
          </div>

          <div className="mb-4 p-2 bg-white border-2 border-gray-400">
            <div className="font-bold text-gray-700 mb-1">Host:</div>
            <div className="text-gray-800">{hostname}</div>
          </div>

          <div className="mb-4 p-2 bg-white border-2 border-gray-400">
            <div className="font-bold text-gray-700 mb-1">Auto-redirect in:</div>
            <div className="text-center text-2xl font-bold text-blue-800">
              {countdown}s
            </div>
          </div>

          <p className="text-gray-700 mb-4 leading-relaxed">
            Sphere is opening a connection to an external website. Click "GO" to continue or "CANCEL" to abort.
          </p>

          {/* Buttons */}
          <div className="flex gap-2">
            <button
              onClick={handleLaunch}
              className="glass-button flex-1 py-2"
            >
              GO
            </button>
            <button
              onClick={() => {
                playChime('stop');
                onCancel();
              }}
              className="glass-button flex-1 py-2"
            >
              CANCEL
            </button>
          </div>
        </div>

        {/* Status Bar */}
        <div className="win2k-statusbar text-xs">
          <span>Ready</span>
        </div>
      </div>
    </div>
  );
}

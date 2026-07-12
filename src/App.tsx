import { useEffect, useRef, useState } from 'react';
import { AssistantStatus, ChatMessage, VoiceAssistantSettings, ApiResponse } from './types';
import SphereOrb from './components/SphereOrb';
import CommandLog from './components/CommandLog';
import CredentialsPanel from './components/CredentialsPanel';
import { playChime } from './utils/audio';
import { Mic, Volume2, Cpu, KeyRound } from 'lucide-react';

export default function App() {
  const [status, setStatus] = useState<AssistantStatus>('IDLE');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [showCredentials, setShowCredentials] = useState(false);
  const [speechRecognitionSupported, setSpeechRecognitionSupported] = useState(true);
  const [iframeRestrictionWarning, setIframeRestrictionWarning] = useState(false);
  const [currentTime, setCurrentTime] = useState('');

  // Voice Synthesis & Listening Settings
  const [settings, setSettings] = useState<VoiceAssistantSettings>({
    pitch: 1.0,
    rate: 1.0,
    volume: 1.0,
    voiceURI: '',
    continuous: true,
  });

  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Web Speech API references
  const recognitionRef = useRef<any>(null);
  const isCurrentlyRecognizing = useRef(false);
  const statusRef = useRef<AssistantStatus>('IDLE');

  // Real-time voice stream analyser for visualizer waves
  const [audioAnalyser, setAudioAnalyser] = useState<AnalyserNode | null>(null);
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null);

  // Sync state ref to avoid closure issues in SpeechRecognition events
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Sync clock time
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toUTCString().replace('GMT', 'UTC'));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Initialize Speech Synthesis Voices
  useEffect(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const loadVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        setAvailableVoices(voices);
        // Default to a premium-sounding English voice (Google, Apple, Microsoft)
        const englishVoice = voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('google')) ||
          voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('natural')) ||
          voices.find(v => v.lang.startsWith('en')) ||
          voices[0];
        if (englishVoice) {
          setSettings(prev => ({ ...prev, voiceURI: englishVoice.voiceURI }));
        }
      };

      loadVoices();
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
      }
    }
  }, []);

  // Initialize Speech Recognition API
  useEffect(() => {
    const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      setSpeechRecognitionSupported(false);
      return;
    }

    const rec = new SpeechRecognitionClass();
    rec.continuous = false; // We process per utterance for precision
    rec.interimResults = false;
    rec.lang = 'en-US';

    rec.onstart = () => {
      isCurrentlyRecognizing.current = true;
    };

    rec.onresult = (event: any) => {
      const resultIndex = event.resultIndex;
      const speechTranscript = event.results[resultIndex][0].transcript;
      const confidence = event.results[resultIndex][0].confidence;

      console.log(`Speech heard: "${speechTranscript}" (Confidence: ${confidence})`);

      if (speechTranscript.trim()) {
        handleUserCommand(speechTranscript.trim());
      }
    };

    rec.onerror = (event: any) => {
      console.warn('Speech Recognition Error:', event.error);

      if (event.error === 'not-allowed') {
        setIframeRestrictionWarning(true);
      }

      // Auto-restart if we timed out in continuous mode
      if (event.error === 'no-speech' && settings.continuous && statusRef.current === 'LISTENING') {
        restartListeningWithDelay();
      } else if (statusRef.current === 'LISTENING') {
        setStatus('IDLE');
        stopMicrophoneVisualizer();
      }
    };

    rec.onend = () => {
      isCurrentlyRecognizing.current = false;

      // Auto-loop: If still in LISTENING state and continuous is true, restart listening
      if (settings.continuous && statusRef.current === 'LISTENING') {
        restartListeningWithDelay();
      }
    };

    recognitionRef.current = rec;

    // Cleanup
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [settings.continuous]);

  // Audio mic streaming for real-time wave drawing
  const startMicrophoneVisualizer = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setAudioStream(stream);

      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtxClass) {
        const audioCtx = new AudioCtxClass();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);
        setAudioAnalyser(analyser);
      }
    } catch (err) {
      console.warn('Microphone visualization capture failed (permissions/iframe constraint):', err);
    }
  };

  const stopMicrophoneVisualizer = () => {
    if (audioStream) {
      audioStream.getTracks().forEach(track => track.stop());
      setAudioStream(null);
    }
    setAudioAnalyser(null);
  };

  const startListening = async () => {
    if (!recognitionRef.current) return;

    // Stop speaking if currently active
    if (window.speechSynthesis && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }

    try {
      setStatus('LISTENING');
      playChime('start');
      await startMicrophoneVisualizer();

      if (!isCurrentlyRecognizing.current) {
        recognitionRef.current.start();
      }
    } catch (e) {
      console.error('Failed to start speech recognition:', e);
      setStatus('IDLE');
      stopMicrophoneVisualizer();
    }
  };

  const stopListening = () => {
    setStatus('STOPPED');
    playChime('stop');
    stopMicrophoneVisualizer();

    if (recognitionRef.current) {
      recognitionRef.current.abort();
    }
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  const restartListeningWithDelay = () => {
    // Avoid double-starting
    if (isCurrentlyRecognizing.current || statusRef.current !== 'LISTENING') return;

    setTimeout(() => {
      if (statusRef.current === 'LISTENING' && recognitionRef.current && !isCurrentlyRecognizing.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {
          // Ignore state conflicts
        }
      }
    }, 400);
  };

  // Speaks the given text using speech synthesis
  const speakText = (text: string, onSpeechFinishedCallback?: () => void) => {
    if (!window.speechSynthesis) {
      if (onSpeechFinishedCallback) onSpeechFinishedCallback();
      return;
    }

    // Cancel any active Speech
    window.speechSynthesis.cancel();

    // Remove speech synthesis formatting like asterisks or Markdown
    const sanitizedText = text
      .replace(/[*_#`~[\]]/g, '')
      .replace(/https?:\/\/\S+/g, 'link');

    const utterance = new SpeechSynthesisUtterance(sanitizedText);

    // Configure voice properties
    if (settings.voiceURI) {
      const voice = availableVoices.find(v => v.voiceURI === settings.voiceURI);
      if (voice) utterance.voice = voice;
    }

    utterance.pitch = settings.pitch;
    utterance.rate = settings.rate;
    utterance.volume = settings.volume;

    utterance.onstart = () => {
      setStatus('SPEAKING');
      stopMicrophoneVisualizer(); // Don't record own speech
    };

    utterance.onend = () => {
      if (onSpeechFinishedCallback) {
        onSpeechFinishedCallback();
      } else if (settings.continuous) {
        // Automatically wake up microphone for next task
        startListening();
      } else {
        setStatus('IDLE');
      }
    };

    utterance.onerror = (e) => {
      console.warn('Speech synthesis utterance error:', e);
      if (onSpeechFinishedCallback) {
        onSpeechFinishedCallback();
      } else if (settings.continuous) {
        startListening();
      } else {
        setStatus('IDLE');
      }
    };

    window.speechSynthesis.speak(utterance);
  };

  // Main voice command processing hub
  const handleUserCommand = async (command: string) => {
    // Add user message to log
    const userMsg: ChatMessage = {
      id: Math.random().toString(),
      role: 'user',
      content: command,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    };
    setMessages(prev => [...prev, userMsg]);

    // Check for explicit "Sphere stop" or "stop" commands locally for instant response
    const lowercaseCmd = command.toLowerCase();
    if (lowercaseCmd.includes('sphere stop') || lowercaseCmd === 'stop' || lowercaseCmd === 'stop sphere') {
      const stopReply = "Deactivating Sphere Voice Assistant core. Standby for reboot.";
      const assistantMsg: ChatMessage = {
        id: Math.random().toString(),
        role: 'assistant',
        content: stopReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      };
      setMessages(prev => [...prev, assistantMsg]);
      speakText(stopReply, () => {
        stopListening();
      });
      return;
    }

    setStatus('THINKING');
    stopMicrophoneVisualizer(); // Stop visualizer during AI thought process
    if (recognitionRef.current) {
      recognitionRef.current.abort(); // Temporarily pause listening
    }

    try {
      // Assemble history formatted safely
      const historyPayload = messages.slice(-10).map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      // Post to our API route
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: command,
          history: historyPayload
        })
      });

      if (!res.ok) {
        throw new Error(`Server returned status ${res.status}`);
      }

      const data: ApiResponse = await res.json();

      // Save assistant response
      const assistantMsg: ChatMessage = {
        id: Math.random().toString(),
        role: 'assistant',
        content: data.speech,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        action: data.action,
        url: data.url
      };
      setMessages(prev => [...prev, assistantMsg]);

      // Auto-open URL in a new tab immediately
      if ((data.action === 'open_url' || data.action === 'search_and_open') && data.url) {
        playChime('success');
        window.open(data.url, '_blank', 'noopener,noreferrer');
      }

      // Speak assistant reply
      speakText(data.speech);

    } catch (error: any) {
      console.error('Command processing failed:', error);
      const errMsg = "Apologies, my server frequency experienced an outage. Please try speaking again.";
      setMessages(prev => [...prev, {
        id: Math.random().toString(),
        role: 'assistant',
        content: errMsg,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      }]);
      speakText(errMsg);
    }
  };

  const handleManualSendMessage = (text: string) => {
    // Treat typed commands exactly like spoken commands
    handleUserCommand(text);
  };

  const handleOrbToggle = () => {
    if (status === 'LISTENING' || status === 'SPEAKING' || status === 'THINKING') {
      stopListening();
    } else {
      startListening();
    }
  };

  const clearLog = () => {
    setMessages([]);
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col font-sans select-none overflow-x-hidden bg-[#008080]">
      {/* Windows 2000 Desktop Background */}
      <div className="win2k-bg absolute inset-0 -z-10" />

      {/* Windows 2000 Title Bar */}
      <div className="win2k-titlebar">
        <span className="win2k-titlebar-text flex items-center gap-2">
          <span>📦</span>
          Sphere AI Assistant - Autonomous Voice Matrix Interface
        </span>
        <div className="win2k-titlebar-buttons">
          <button className="glass-button w-6 h-6 text-xs">_</button>
          <button className="glass-button w-6 h-6 text-xs">□</button>
          <button className="glass-button w-6 h-6 text-xs">✕</button>
        </div>
      </div>

      {/* Main Content Window */}
      <main className="relative flex-1 flex flex-col overflow-hidden">
        <div className="glass-panel m-4 rounded-none flex-1 flex flex-col">

          {/* Tool Bar / Menu */}
          <div className="border-b-2 border-stone-400 bg-gray-200 px-2 py-1 flex gap-1 flex-wrap">
            <button className="glass-button px-4 py-1 flex items-center gap-1 text-xs">
              <Mic size={14} />
              <span>Listen</span>
            </button>
            <button className="glass-button px-4 py-1 flex items-center gap-1 text-xs">
              <Volume2 size={14} />
              <span>Settings</span>
            </button>
            <button
              onClick={() => setShowCredentials(!showCredentials)}
              className="glass-button px-4 py-1 flex items-center gap-1 text-xs"
            >
              <KeyRound size={14} />
              <span>Credentials</span>
            </button>
            <button className="glass-button px-4 py-1 flex items-center gap-1 text-xs">
              <Cpu size={14} />
              <span>System</span>
            </button>
            <div className="flex-1" />
            <span className="text-xs py-1 px-2 font-mono text-gray-700">{currentTime || "SYNCING..."}</span>
          </div>

          {/* Status Bar */}
          <div className="win2k-statusbar">
            <div className="win2k-statusbar-field flex-1">
              Status: <span className="font-bold ml-1 text-blue-800">{status}</span>
            </div>
            <div className="w-24 win2k-statusbar-field text-right text-xs">
              {messages.length} messages
            </div>
          </div>

          {/* Main Layout */}
          <div className="flex-1 flex gap-2 p-2 overflow-hidden">

            {/* Left Sidebar - Sphere Orb */}
            <div className="flex flex-col gap-2 w-80">
              <div className="glass-panel p-4 flex-1 border-2">
                <SphereOrb
                  status={status}
                  onClick={handleOrbToggle}
                  audioAnalyser={audioAnalyser}
                />
              </div>

              {/* Audio Settings Panel */}
              <div className="glass-panel p-3 border-2">
                <div className="font-bold text-xs mb-2 pb-1 border-b border-gray-400">
                  📻 Audio Settings
                </div>

                <div className="space-y-2 text-xs">
                  {/* Voice selector */}
                  <div>
                    <label className="block text-gray-700 font-bold mb-1">Voice:</label>
                    <select
                      value={settings.voiceURI}
                      onChange={(e) => setSettings(prev => ({ ...prev, voiceURI: e.target.value }))}
                      className="w-full px-2 py-1 bg-white border-2 border-stone-400 outline-none font-mono text-xs"
                    >
                      {availableVoices.length === 0 ? (
                        <option>Default System Voice</option>
                      ) : (
                        availableVoices.map(voice => (
                          <option key={voice.voiceURI} value={voice.voiceURI}>
                            {voice.name} ({voice.lang})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  {/* Pitch */}
                  <div>
                    <div className="flex justify-between mb-0.5">
                      <label className="font-bold text-gray-700">Pitch:</label>
                      <span className="font-mono">{settings.pitch.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="1.5"
                      step="0.1"
                      value={settings.pitch}
                      onChange={(e) => setSettings(prev => ({ ...prev, pitch: parseFloat(e.target.value) }))}
                      className="w-full"
                    />
                  </div>

                  {/* Rate */}
                  <div>
                    <div className="flex justify-between mb-0.5">
                      <label className="font-bold text-gray-700">Rate:</label>
                      <span className="font-mono">{settings.rate.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="1.5"
                      step="0.1"
                      value={settings.rate}
                      onChange={(e) => setSettings(prev => ({ ...prev, rate: parseFloat(e.target.value) }))}
                      className="w-full"
                    />
                  </div>

                  {/* Continuous Mode */}
                  <div className="border-t border-gray-400 pt-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.continuous}
                        onChange={() => {
                          playChime('click');
                          setSettings(prev => ({ ...prev, continuous: !prev.continuous }));
                        }}
                        className="w-4 h-4"
                      />
                      <span className="font-bold text-gray-700">Continuous Mode</span>
                    </label>
                    <p className="text-gray-600 text-xs mt-1">Auto-resume after speaking</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Content - Command Log and Chat */}
            <div className="flex-1 flex flex-col gap-2 overflow-hidden min-w-0">
              {/* Warnings */}
              {(!speechRecognitionSupported || iframeRestrictionWarning) && (
                <div className="glass-panel p-2 border-2 bg-yellow-100">
                  {!speechRecognitionSupported && (
                    <div className="text-xs text-red-700 font-bold">
                      ⚠️ Speech Recognition Not Supported - Use text input below
                    </div>
                  )}
                  {iframeRestrictionWarning && (
                    <div className="text-xs text-orange-700 font-bold">
                      ⚠️ Voice permissions restricted - Try opening in new tab
                    </div>
                  )}
                </div>
              )}

              {/* Command Log */}
              <div className="flex-1 overflow-hidden">
                <CommandLog
                  messages={messages}
                  onSendMessage={handleManualSendMessage}
                  onClearLog={clearLog}
                  isThinking={status === 'THINKING'}
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Credentials Panel */}
      {showCredentials && (
        <CredentialsPanel onClose={() => setShowCredentials(false)} />
      )}
    </div>
  );
}

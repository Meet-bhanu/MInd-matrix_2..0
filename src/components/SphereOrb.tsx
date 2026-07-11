import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, Cpu, Power, HelpCircle } from 'lucide-react';
import { AssistantStatus } from '../types';
import { playChime } from '../utils/audio';

interface SphereOrbProps {
  status: AssistantStatus;
  onClick: () => void;
  audioAnalyser?: AnalyserNode | null;
}

export default function SphereOrb({ status, onClick, audioAnalyser }: SphereOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const animationRef = useRef<number | null>(null);
  const phaseRef = useRef<number>(0);

  // Status mapping to elegant labels and colors
  const statusInfo = {
    IDLE: {
      label: 'STANDBY',
      desc: 'Sphere is dormant. Tap to wake.',
      colorClass: 'from-cyan-100/50 to-blue-200/50 text-slate-600 border-cyan-200/40',
      glowColor: 'rgba(165, 243, 252, 0.4)',
    },
    LISTENING: {
      label: 'LISTENING',
      desc: 'Listening to your voice command...',
      colorClass: 'from-cyan-200/60 to-purple-200/60 text-cyan-800 border-cyan-300/60 sphere-orb-listening',
      glowColor: 'rgba(165, 243, 252, 0.8)',
    },
    THINKING: {
      label: 'THINKING',
      desc: 'Decoding verbal grid data...',
      colorClass: 'from-purple-200/60 to-pink-200/60 text-purple-800 border-purple-300/60 animate-pulse',
      glowColor: 'rgba(233, 213, 255, 0.7)',
    },
    SPEAKING: {
      label: 'SPEAKING',
      desc: 'Transmitting audio synthesizers...',
      colorClass: 'from-pink-200/60 to-cyan-200/60 text-pink-800 border-pink-300/60',
      glowColor: 'rgba(251, 207, 232, 0.8)',
    },
    STOPPED: {
      label: 'OFFLINE',
      desc: 'Halted. Tap to initialize core.',
      colorClass: 'from-slate-100 to-slate-200 text-slate-400 border-slate-300/30',
      glowColor: 'rgba(148, 163, 184, 0.1)',
    },
  };

  const info = statusInfo[status];

  // Draw animated waveform on Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = canvas.offsetWidth * window.devicePixelRatio);
    let height = (canvas.height = canvas.offsetHeight * window.devicePixelRatio);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      height = canvas.height = canvas.offsetHeight * window.devicePixelRatio;
    };

    window.addEventListener('resize', handleResize);

    const dataArray = audioAnalyser ? new Uint8Array(audioAnalyser.frequencyBinCount) : null;

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      phaseRef.current += 0.04;

      const scale = window.devicePixelRatio;
      const centerX = width / 2;
      const centerY = height / 2;
      const baseRadius = (width < height ? width : height) * 0.35;

      // Draw Y2K Orbital grid rings
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1 * scale;
      ctx.beginPath();
      ctx.arc(centerX, centerY, baseRadius * 1.25, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(centerX, centerY, baseRadius * 0.8, 0, Math.PI * 2);
      ctx.stroke();

      // Collect real microphone amplitude if available
      let micVolume = 0;
      if (audioAnalyser && dataArray && status === 'LISTENING') {
        audioAnalyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        micVolume = sum / dataArray.length / 255; // Normalized 0-1
      }

      // Draw animated waves matching status
      if (status === 'STOPPED') {
        // Simple dormant flat holographic line in middle
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 2 * scale;
        ctx.beginPath();
        ctx.moveTo(centerX - baseRadius * 0.8, centerY);
        ctx.lineTo(centerX + baseRadius * 0.8, centerY);
        ctx.stroke();
      } 
      else if (status === 'THINKING') {
        // Swirling cybernetic rings spinning
        const ringCount = 3;
        for (let r = 0; r < ringCount; r++) {
          const spinPhase = phaseRef.current * (1 + r * 0.3);
          const rRadius = baseRadius * (0.6 + r * 0.2);
          
          ctx.strokeStyle = r === 0 
            ? 'rgba(165, 243, 252, 0.6)' // cyan
            : r === 1 
            ? 'rgba(233, 213, 255, 0.6)' // purple
            : 'rgba(251, 207, 232, 0.6)'; // pink
            
          ctx.lineWidth = 1.5 * scale;
          ctx.beginPath();
          
          // Draw dashed circles spinning
          for (let theta = 0; theta < Math.PI * 2; theta += 0.1) {
            const currentTheta = theta + spinPhase;
            const sizeMod = Math.sin(theta * 3 + phaseRef.current) * 4 * scale;
            const x = centerX + Math.cos(currentTheta) * (rRadius + sizeMod);
            const y = centerY + Math.sin(currentTheta) * (rRadius + sizeMod);
            
            if (theta === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.stroke();
        }
      } 
      else {
        // Generative sine-waves traversing the sphere
        const waveCount = status === 'LISTENING' ? 4 : status === 'SPEAKING' ? 5 : 3;
        
        for (let w = 0; w < waveCount; w++) {
          ctx.beginPath();
          
          let color = 'rgba(165, 243, 252, 0.4)'; // Cyan default
          if (w === 1) color = 'rgba(233, 213, 255, 0.4)'; // Purple
          if (w === 2) color = 'rgba(251, 207, 232, 0.4)'; // Pink
          if (w === 3) color = 'rgba(165, 243, 252, 0.25)';
          
          ctx.strokeStyle = color;
          ctx.lineWidth = (status === 'LISTENING' ? 2 : 1.5) * scale;
          
          // Dynamic parameters for sine wave calculations
          const frequency = 0.02 + w * 0.008;
          let amplitude = baseRadius * 0.2;
          
          if (status === 'LISTENING') {
            amplitude = baseRadius * (0.15 + micVolume * 0.6 + Math.sin(phaseRef.current * 2 + w) * 0.08);
          } else if (status === 'SPEAKING') {
            amplitude = baseRadius * (0.22 + Math.sin(phaseRef.current * 3 + w * 1.5) * 0.15);
          } else { // IDLE standby
            amplitude = baseRadius * (0.07 + Math.sin(phaseRef.current + w) * 0.02);
          }

          const startX = centerX - baseRadius * 0.95;
          const endX = centerX + baseRadius * 0.95;

          for (let x = startX; x <= endX; x += 1.5 * scale) {
            // Apply gaussian-like envelope so waves taper beautifully at the borders of the sphere
            const normalizedDist = (x - startX) / (endX - startX); // 0 to 1
            const envelope = Math.sin(normalizedDist * Math.PI); // Smooth curve peaking at 0.5
            
            const sineY = Math.sin(x * frequency - phaseRef.current * 2 + w * Math.PI / 4) * amplitude * envelope;
            const drawY = centerY + sineY;
            
            if (x === startX) {
              ctx.moveTo(x, drawY);
            } else {
              ctx.lineTo(x, drawY);
            }
          }
          ctx.stroke();
        }
      }

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [status, audioAnalyser]);

  const handleOrbPress = () => {
    playChime('click');
    onClick();
  };

  // Icon mapping based on current status
  const renderStatusIcon = () => {
    const size = 32;
    switch (status) {
      case 'LISTENING':
        return <Mic size={size} className="text-cyan-600 animate-pulse" />;
      case 'THINKING':
        return <Cpu size={size} className="text-purple-600 animate-spin" style={{ animationDuration: '3s' }} />;
      case 'SPEAKING':
        return <Volume2 size={size} className="text-pink-600 animate-bounce" />;
      case 'STOPPED':
        return <MicOff size={size} className="text-slate-400" />;
      default:
        return <Power size={size} className="text-slate-500 hover:text-cyan-500 transition" />;
    }
  };

  return (
    <div id="sphere-container" className="flex flex-col items-center justify-center p-6 glass-panel rounded-[36px] border border-white/60 shadow-xl select-none">
      
      {/* Decorative Y2K Frame Header */}
      <div className="w-full flex justify-between items-center px-4 py-1.5 border border-slate-300/40 rounded-xl bg-white/20 font-mono text-[9px] text-slate-500 tracking-wider mb-8">
        <div className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${status === 'LISTENING' ? 'bg-cyan-500 animate-ping' : status === 'STOPPED' ? 'bg-slate-300' : 'bg-green-400'}`} />
          <span>SYS_STATUS: {info.label}</span>
        </div>
        <div className="flex items-center gap-2">
          <span>FREQ: 1.02 GHz</span>
        </div>
      </div>

      {/* Main Glass Sphere Interactive Button */}
      <div 
        className="relative w-64 h-64 md:w-72 md:h-72 rounded-full cursor-pointer flex items-center justify-center group mb-6 sphere-core-style transition-all duration-500"
        onClick={handleOrbPress}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Ambient Holographic Glow Aura */}
        <div 
          className="absolute inset-0 rounded-full blur-3xl opacity-60 mix-blend-screen transition-all duration-700"
          style={{
            background: `radial-gradient(circle, ${info.glowColor} 0%, rgba(255,255,255,0) 70%)`,
            transform: hovered ? 'scale(1.1)' : 'scale(1)',
          }}
        />

        {/* Outer glass ring border decoration */}
        <div className="absolute inset-2 rounded-full border border-white/60 bg-white/10 backdrop-blur-sm pointer-events-none shadow-inner" />
        <div className="absolute inset-4 rounded-full border border-dashed border-slate-400/20 pointer-events-none animate-spin" style={{ animationDuration: '60s' }} />

        {/* Dynamic Wave Canvas */}
        <canvas 
          ref={canvasRef}
          className="absolute inset-0 w-full h-full rounded-full pointer-events-none"
        />

        {/* Core Pulsing Glowing Orb Center */}
        <div className={`absolute w-24 h-24 rounded-full bg-gradient-to-tr ${info.colorClass} sphere-inner-style border border-white/85 shadow-lg flex items-center justify-center transition-all duration-500 hover:scale-110 active:scale-95`}>
          {renderStatusIcon()}
        </div>
      </div>

      {/* Status Details */}
      <div className="text-center px-4">
        <h4 className="font-display text-lg font-bold text-slate-800 tracking-tight mb-1">
          {status === 'STOPPED' ? 'SPHERE INITIALIZER' : 'SPHERE VOICE V.1'}
        </h4>
        <p className="font-mono text-xs text-slate-500 h-10 max-w-xs mx-auto leading-relaxed">
          {info.desc}
        </p>
      </div>

      {/* Footnote instruction block */}
      <div className="w-full mt-6 pt-5 border-t border-slate-200/50 flex flex-col items-center gap-1 text-center font-mono text-[10px] text-slate-400">
        <div className="flex items-center gap-1 font-semibold text-slate-500">
          <HelpCircle size={11} />
          <span>VOICE RECOGNITION TRIGGERS</span>
        </div>
        <span>Say "Open Google" or "Search cute puppies"</span>
        <span>To turn off listening, say <strong className="text-pink-500">"Sphere stop"</strong></span>
      </div>
    </div>
  );
}

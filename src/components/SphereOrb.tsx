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

  // Status mapping for Windows 2000 style
  const statusInfo = {
    IDLE: {
      label: 'READY',
      desc: 'Click to activate listening',
      color: '#0000ff',
      textColor: '#000080',
    },
    LISTENING: {
      label: 'LISTENING',
      desc: 'Microphone is active...',
      color: '#00ff00',
      textColor: '#008000',
    },
    THINKING: {
      label: 'PROCESSING',
      desc: 'Analyzing your command...',
      color: '#ffff00',
      textColor: '#808000',
    },
    SPEAKING: {
      label: 'SPEAKING',
      desc: 'Voice output active...',
      color: '#ff00ff',
      textColor: '#800080',
    },
    STOPPED: {
      label: 'OFFLINE',
      desc: 'System standby',
      color: '#808080',
      textColor: '#404040',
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

      // Draw Windows 2000 style grid
      ctx.strokeStyle = '#c0c0c0';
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

      // Draw animated waves
      if (status === 'STOPPED') {
        // Flat line
        ctx.strokeStyle = '#808080';
        ctx.lineWidth = 2 * scale;
        ctx.beginPath();
        ctx.moveTo(centerX - baseRadius * 0.8, centerY);
        ctx.lineTo(centerX + baseRadius * 0.8, centerY);
        ctx.stroke();
      } 
      else if (status === 'THINKING') {
        // Spinning rings
        const ringCount = 3;
        for (let r = 0; r < ringCount; r++) {
          const spinPhase = phaseRef.current * (1 + r * 0.3);
          const rRadius = baseRadius * (0.6 + r * 0.2);
          
          ctx.strokeStyle = r === 0 
            ? '#0000ff'
            : r === 1 
            ? '#ffff00'
            : '#ff0000';
            
          ctx.lineWidth = 1.5 * scale;
          ctx.beginPath();
          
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
        // Sine waves
        const waveCount = status === 'LISTENING' ? 4 : status === 'SPEAKING' ? 5 : 3;
        
        for (let w = 0; w < waveCount; w++) {
          ctx.beginPath();
          
          let color = '#0000ff';
          if (w === 1) color = '#00ff00';
          if (w === 2) color = '#ff0000';
          if (w === 3) color = '#00ffff';
          
          ctx.strokeStyle = color;
          ctx.lineWidth = (status === 'LISTENING' ? 2 : 1.5) * scale;
          
          const frequency = 0.02 + w * 0.008;
          let amplitude = baseRadius * 0.2;
          
          if (status === 'LISTENING') {
            amplitude = baseRadius * (0.15 + micVolume * 0.6 + Math.sin(phaseRef.current * 2 + w) * 0.08);
          } else if (status === 'SPEAKING') {
            amplitude = baseRadius * (0.22 + Math.sin(phaseRef.current * 3 + w * 1.5) * 0.15);
          } else {
            amplitude = baseRadius * (0.07 + Math.sin(phaseRef.current + w) * 0.02);
          }

          const startX = centerX - baseRadius * 0.95;
          const endX = centerX + baseRadius * 0.95;

          for (let x = startX; x <= endX; x += 1.5 * scale) {
            const normalizedDist = (x - startX) / (endX - startX);
            const envelope = Math.sin(normalizedDist * Math.PI);
            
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
    <div id="sphere-container" className="flex flex-col items-center justify-center p-3 glass-panel border-2 select-none">
      
      {/* Windows 2000 Title Bar */}
      <div className="w-full win2k-titlebar mb-2 -mx-3 -mt-3">
        <span className="win2k-titlebar-text text-sm">🔊 Voice Indicator</span>
      </div>

      {/* Status Indicator Box */}
      <div className="w-full mb-3 p-2 bg-white border-2 border-gray-400 font-mono text-xs">
        <div className="flex items-center gap-2 mb-1">
          <div 
            className="w-3 h-3 rounded-sm"
            style={{ backgroundColor: statusInfo[status].color }}
          />
          <span className="font-bold">{statusInfo[status].label}</span>
        </div>
        <div className="text-gray-700 text-xs pl-5">{statusInfo[status].desc}</div>
      </div>

      {/* Status Visualization Canvas */}
      <div 
        className="w-full h-32 border-2 border-gray-400 bg-black flex items-center justify-center cursor-pointer hover:bg-gray-800 active:bg-gray-900 transition-colors mb-3"
        onClick={handleOrbPress}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <canvas 
          ref={canvasRef}
          className="w-full h-full"
        />
      </div>

      {/* Control Buttons */}
      <div className="w-full flex gap-2">
        <button 
          onClick={handleOrbPress}
          className="glass-button flex-1 py-2"
        >
          {status === 'LISTENING' || status === 'SPEAKING' ? 'Stop' : 'Listen'}
        </button>
        <button className="glass-button px-3 py-2">?</button>
      </div>
    </div>
  );
}

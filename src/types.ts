export type AssistantStatus = 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'STOPPED';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  action?: string;
  url?: string;
  isSpeechTriggered?: boolean;
}

export interface VoiceAssistantSettings {
  pitch: number;
  rate: number;
  volume: number;
  voiceURI: string;
  continuous: boolean;
}

export interface ApiResponse {
  speech: string;
  action: 'open_url' | 'search_and_open' | 'none';
  url: string;
  query?: string;
}

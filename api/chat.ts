import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { default: express } = require('express');
const { default: dotenv } = require('dotenv');
const { GoogleGenAI } = require('@google/genai');

dotenv.config();

const app = express();
app.use(express.json());

const ENV_PATH = process.cwd() + '/.env';
const fs = require('fs');

function readEnvFile() {
  const result: Record<string, string> = {};
  if (!fs.existsSync(ENV_PATH)) return result;
  const content = fs.readFileSync(ENV_PATH, 'utf-8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.substring(0, eqIdx).trim();
    let value = trimmed.substring(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function configureAiBackend() {
  const envData = readEnvFile();
  const geminiEnv = (process.env.GEMINI_API_KEY || envData.GEMINI_API_KEY || '').trim();
  const groqEnv = (process.env.GROQ_API_KEY || envData.GROQ_API_KEY || '').trim();
  const anthropicEnv = (process.env.ANTHROPIC_API_KEY || envData.ANTHROPIC_API_KEY || '').trim();
  process.env.GEMINI_API_KEY = geminiEnv;
  process.env.GROQ_API_KEY = groqEnv;
  process.env.ANTHROPIC_API_KEY = anthropicEnv;
  return { geminiEnv, groqEnv, anthropicEnv };
}

const { geminiEnv } = configureAiBackend();
let genai: any = null;
if (geminiEnv) {
  genai = new GoogleGenAI({ apiKey: geminiEnv });
}

const SYSTEM_PROMPT = `You are Sphere, a highly advanced AI assistant. Return valid JSON only with fields speech, action, url, query.`;

function localFallback(message: string) {
  return {
    speech: `I heard: "${message}". I’m running in local fallback mode.`,
    action: 'none',
    url: '',
  };
}

async function callGemini(message: string, history: any[], webContext: string) {
  if (!genai) throw new Error('Gemini not configured');
  const contents: any[] = [];
  for (const msg of history) {
    contents.push({ role: msg.role === 'user' ? 'user' : 'model', parts: [{ text: msg.content }] });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });
  const response = await genai.models.generateContent({
    model: 'gemini-2.0-flash',
    contents,
    config: { systemInstruction: SYSTEM_PROMPT + webContext, temperature: 0.6, maxOutputTokens: 1024, responseMimeType: 'application/json' },
  });
  const text = response.text ?? '';
  return JSON.parse(text);
}

app.post('/api/chat', async (req: any, res: any) => {
  try {
    const { message, history } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required.' });
    const result = genai ? await callGemini(message, history || [], '') : localFallback(message);
    return res.json(result);
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Internal server error.' });
  }
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  return new Promise((resolve) => {
    const dummyReq = req as any;
    const dummyRes = res as any;
    app.handle(dummyReq, dummyRes, () => resolve(undefined));
  });
}

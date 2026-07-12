import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { default: express } = require('express');
const { default: dotenv } = require('dotenv');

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

function writeEnvFile(data: Record<string, string>) {
  const existing = readEnvFile();
  const merged = { ...existing, ...data };
  const lines: string[] = [];
  for (const [key, value] of Object.entries(merged)) {
    if (!key.trim()) continue;
    lines.push(`${key}="${String(value).replace(/"/g, '\\"')}"`);
  }
  fs.writeFileSync(ENV_PATH, lines.join('\n') + '\n', 'utf-8');
}

app.get('/api/credentials', (req, res) => {
  const envData = readEnvFile();
  const configured: Record<string, string> = {};
  for (const [key, value] of Object.entries(envData)) {
    if (!value || value.startsWith('MY_') || value.startsWith('YOUR_')) continue;
    configured[key] = 'configured';
  }
  res.json({ credentials: configured });
});

app.post('/api/credentials', (req, res) => {
  try {
    const { credentials } = req.body;
    if (!credentials || typeof credentials !== 'object') {
      return res.status(400).json({ error: 'credentials object is required.' });
    }

    const envData = readEnvFile();
    for (const [key, value] of Object.entries(credentials)) {
      if (typeof key === 'string' && typeof value === 'string' && value.trim()) {
        envData[key] = value.trim();
      }
    }
    writeEnvFile(envData);
    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to save credentials.' });
  }
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  return new Promise((resolve) => {
    const dummyReq = req as any;
    const dummyRes = res as any;
    app.handle(dummyReq, dummyRes, () => resolve(undefined));
  });
}

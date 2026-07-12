import { useEffect, useState } from 'react';
import { X, Shield, KeyRound } from 'lucide-react';

interface CredentialsPanelProps {
  onClose: () => void;
}

const DEFAULT_FIELDS = [
  { key: 'GEMINI_API_KEY', label: 'Gemini API Key' },
  { key: 'ANTHROPIC_API_KEY', label: 'Anthropic API Key' },
  { key: 'GROQ_API_KEY', label: 'Groq API Key' },
];

export default function CredentialsPanel({ onClose }: CredentialsPanelProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [configuredKeys, setConfiguredKeys] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadCredentials = async () => {
      try {
        const res = await fetch('/api/credentials');
        if (!res.ok) throw new Error('Failed to load credentials');
        const data = await res.json();
        const configured = Object.keys(data.credentials || {});
        setConfiguredKeys(configured);
        setStatus(configured.length ? `${configured.length} credential(s) ready.` : 'No saved credentials yet.');
      } catch (err) {
        console.error(err);
        setStatus('Could not load saved credentials.');
      } finally {
        setLoading(false);
      }
    };

    loadCredentials();
  }, []);

  const handleChange = (key: string, value: string) => {
    setValues(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setStatus('Saving...');
    const payload: Record<string, string> = {};

    DEFAULT_FIELDS.forEach(field => {
      const value = (values[field.key] || '').trim();
      if (value) payload[field.key] = value;
    });

    const customKey = (values.customKey || '').trim();
    const customValue = (values.customValue || '').trim();
    if (customKey && customValue) {
      payload[customKey] = customValue;
    }

    try {
      const res = await fetch('/api/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credentials: payload }),
      });

      if (!res.ok) throw new Error('Save failed');
      setStatus('Credentials saved successfully.');
    } catch (err) {
      console.error(err);
      setStatus('Failed to save credentials.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-xl rounded-none border-2 border-stone-400 bg-[#e6e6e6] shadow-2xl">
        <div className="flex items-center justify-between border-b-2 border-stone-400 bg-[#0a246a] px-3 py-2 text-white">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Shield size={16} />
            Credentials Vault
          </div>
          <button onClick={onClose} className="rounded-none border border-white/40 bg-[#c0c0c0] p-1 text-black">
            <X size={14} />
          </button>
        </div>

        <div className="space-y-3 bg-[#e6e6e6] p-4 text-xs">
          <div className="rounded-none border border-stone-400 bg-white p-3">
            <div className="mb-2 flex items-center gap-2 font-bold text-gray-700">
              <KeyRound size={14} />
              Securely store API keys and service credentials
            </div>
            <p className="text-[11px] text-gray-600">
              Values are written to the server .env file and reloaded on restart.
            </p>
          </div>

          {DEFAULT_FIELDS.map(field => (
            <div key={field.key} className="rounded-none border border-stone-400 bg-[#f4f4f4] p-3">
              <label className="mb-1 block font-bold text-gray-700">{field.label}</label>
              <input
                type="password"
                value={values[field.key] || ''}
                onChange={(e) => handleChange(field.key, e.target.value)}
                placeholder={loading ? 'Loading...' : configuredKeys.includes(field.key) ? '••••••••' : 'Enter value'}
                className="w-full border border-stone-400 bg-white px-2 py-1 text-xs outline-none"
              />
              {configuredKeys.includes(field.key) && (
                <div className="mt-1 text-[10px] text-green-700">Configured and stored securely</div>
              )}
            </div>
          ))}

          <div className="rounded-none border border-stone-400 bg-[#f4f4f4] p-3">
            <label className="mb-1 block font-bold text-gray-700">Custom Key</label>
            <input
              type="text"
              value={values.customKey || ''}
              onChange={(e) => handleChange('customKey', e.target.value)}
              placeholder="e.g. OPENAI_API_KEY"
              className="mb-2 w-full border border-stone-400 bg-white px-2 py-1 text-xs outline-none"
            />
            <label className="mb-1 block font-bold text-gray-700">Custom Value</label>
            <input
              type="password"
              value={values.customValue || ''}
              onChange={(e) => handleChange('customValue', e.target.value)}
              placeholder="Enter custom credential"
              className="w-full border border-stone-400 bg-white px-2 py-1 text-xs outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] text-gray-700">{status}</div>
            <button onClick={handleSave} className="rounded-none border border-stone-400 bg-[#c0c0c0] px-3 py-1 text-xs font-bold">
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

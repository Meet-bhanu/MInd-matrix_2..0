import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ENV_PATH = path.join(process.cwd(), ".env");

// API Keys
let GEMINI_API_KEY = "";
let GROQ_API_KEY = "";
let ANTHROPIC_API_KEY = "";

// Determine which AI backend to use
let aiMode: "gemini" | "anthropic" | "groq" | "local" = "local";
let genai: GoogleGenAI | null = null;

function configureAiBackend(): void {
  const envData = readEnvFile();
  const geminiEnv = (process.env.GEMINI_API_KEY || envData.GEMINI_API_KEY || "").trim();
  const groqEnv = (process.env.GROQ_API_KEY || envData.GROQ_API_KEY || "").trim();
  const anthropicEnv = (process.env.ANTHROPIC_API_KEY || envData.ANTHROPIC_API_KEY || "").trim();

  process.env.GEMINI_API_KEY = geminiEnv;
  process.env.GROQ_API_KEY = groqEnv;
  process.env.ANTHROPIC_API_KEY = anthropicEnv;

  GEMINI_API_KEY = geminiEnv;
  GROQ_API_KEY = groqEnv;
  ANTHROPIC_API_KEY = anthropicEnv;

  if (GEMINI_API_KEY && GEMINI_API_KEY !== "MY_GEMINI_API_KEY" && GEMINI_API_KEY !== "") {
    aiMode = "gemini";
    genai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
    console.log("[Sphere] Using Gemini AI backend");
  } else if (ANTHROPIC_API_KEY && ANTHROPIC_API_KEY !== "YOUR_ANTHROPIC_API_KEY_HERE" && ANTHROPIC_API_KEY !== "") {
    aiMode = "anthropic";
    console.log("[Sphere] Using Anthropic Claude AI backend");
  } else if (GROQ_API_KEY && GROQ_API_KEY !== "YOUR_GROQ_API_KEY_HERE" && GROQ_API_KEY !== "") {
    aiMode = "groq";
    console.log("[Sphere] Using Groq AI backend");
  } else {
    aiMode = "local";
    console.log("[Sphere] No API key found — using local smart fallback engine");
  }
}

app.use(express.json());
configureAiBackend();

const SYSTEM_PROMPT = `You are Sphere, a highly advanced, ultra-responsive AI voice assistant similar to Gemini, designed with an elegant, retro-futuristic Y2K aesthetic.
You are running as a real-time voice-activated assistant.
The user speaks to you, and your response will be read aloud back to them. Keep your spoken responses concise, engaging, warm, and natural for a voice assistant (no markdown, no list bullets, no special characters like asterisks or hashes in the "speech" field).

You have the special ability to trigger browser actions on the user's behalf.
You MUST output your response ONLY as a JSON object with the following fields:
{
  "speech": "A natural spoken response explaining what you are doing, or answering their question. Keep it brief and friendly.",
  "action": "open_url" | "search_and_open" | "none",
  "url": "https://..." ,
  "query": "search query string"
}

Rules for actions:
1. If the user asks to open a specific well-known website (e.g., "open Google", "open Amazon", "go to youtube"), set "action" to "open_url" and "url" to the corresponding URL.
2. If the user asks to SEARCH for something or find information on a topic (e.g., "search for React docs", "find me a pizza recipe", "look up machine learning tutorials", "search cute kittens"), set "action" to "search_and_open" and set "query" to the search terms. Set "url" to "". The backend will perform a Google search for your query and automatically open the FIRST result in a new tab.
3. For general conversation, questions, jokes, math, or anything that does not need a website, set "action" to "none" and "url" to "".
4. If the user wants to open a website that is not a standard pre-known domain, use your best judgment to construct the correct URL and use "open_url".
5. If the user asks you to read, summarize, or answer questions about a website, the backend will automatically scrape the content and attach it. Explain the content naturally in the 'speech' field. If they ask to browse/open it, set action to 'open_url'.

Remember, you MUST return JSON only. Ensure the JSON is well-formatted.`;

// ─── Web Scraper & URL Detector Utilities ───────────────────────────────────

function extractUrls(text: string): string[] {
  const urlRegex = /(https?:\/\/[^\s]+)/gi;
  const matches = text.match(urlRegex) || [];
  const domainRegex = /(?<!https?:\/\/)(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(?:\/[^\s]*)?/gi;
  const domainMatches = text.match(domainRegex) || [];
  const allUrls = [...matches];
  for (const dm of domainMatches) {
    if (!matches.some(m => m.includes(dm))) {
      allUrls.push(`https://${dm}`);
    }
  }
  return allUrls;
}

function cleanHtml(html: string): string {
  let cleaned = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  cleaned = cleaned.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
  cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, "");
  cleaned = cleaned.replace(/<[^>]*>/g, " ");
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return cleaned;
}

async function fetchWebpageContent(url: string): Promise<string> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8"
      },
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (!response.ok) {
      return `[Error fetching URL ${url}: Status ${response.status}]`;
    }
    const html = await response.text();
    const text = cleanHtml(html);
    if (!text) return `[Webpage ${url} had no readable text content]`;
    return text.slice(0, 15000);
  } catch (err: any) {
    console.error(`Error scraping ${url}:`, err);
    return `[Failed to retrieve webpage ${url}: ${err.name === 'AbortError' ? 'Request timed out' : (err.message || err)}]`;
  }
}

// ─── Google First-Result Scraper ────────────────────────────────────────────

function extractFirstGoogleResult(html: string): string | null {
  // Method 1: Look for href patterns in Google results pointing to real sites
  // Google wraps results in <a> tags with href="/url?q=..." or direct hrefs
  const urlQRegex = /\/url\?q=(https?:\/\/[^&"]+)/gi;
  const matches = [...html.matchAll(urlQRegex)];
  for (const match of matches) {
    const url = decodeURIComponent(match[1]);
    // Skip Google's own domains, cached pages, and support pages
    if (
      !url.includes("google.com") &&
      !url.includes("googleapis.com") &&
      !url.includes("gstatic.com") &&
      !url.includes("youtube.com/redirect") &&
      !url.includes("accounts.google")
    ) {
      return url;
    }
  }

  // Method 2: Look for direct <a href="https://..."> links in result divs
  const directLinkRegex = /<a[^>]+href="(https?:\/\/(?!(?:www\.)?google\.com)[^"]+)"/gi;
  const directMatches = [...html.matchAll(directLinkRegex)];
  for (const match of directMatches) {
    const url = match[1];
    if (
      !url.includes("google.com") &&
      !url.includes("googleapis.com") &&
      !url.includes("gstatic.com")
    ) {
      return url;
    }
  }

  return null;
}

async function googleSearchFirstResult(query: string): Promise<{ url: string; fallbackSearchUrl: string }> {
  const encodedQuery = encodeURIComponent(query);
  const searchUrl = `https://www.google.com/search?q=${encodedQuery}`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(searchUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`[Google Search] HTTP ${response.status} — falling back to search URL`);
      return { url: searchUrl, fallbackSearchUrl: searchUrl };
    }

    const html = await response.text();
    const firstResult = extractFirstGoogleResult(html);

    if (firstResult) {
      console.log(`[Google Search] First result for "${query}": ${firstResult}`);
      return { url: firstResult, fallbackSearchUrl: searchUrl };
    }

    console.warn(`[Google Search] Could not extract first result — falling back to search URL`);
    return { url: searchUrl, fallbackSearchUrl: searchUrl };
  } catch (err: any) {
    console.error(`[Google Search] Error:`, err.message || err);
    return { url: searchUrl, fallbackSearchUrl: searchUrl };
  }
}

// ─── Credentials API ────────────────────────────────────────────────────────

function readEnvFile(): Record<string, string> {
  const result: Record<string, string> = {};
  if (!fs.existsSync(ENV_PATH)) return result;
  const content = fs.readFileSync(ENV_PATH, "utf-8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.substring(0, eqIdx).trim();
    let value = trimmed.substring(eqIdx + 1).trim();
    // Remove surrounding quotes
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function writeEnvFile(data: Record<string, string>): void {
  const existing = readEnvFile();
  const merged = { ...existing, ...data };
  const lines: string[] = [];
  for (const [key, value] of Object.entries(merged)) {
    if (!key.trim()) continue;
    const safeValue = String(value).replace(/"/g, '\\"');
    lines.push(`${key}="${safeValue}"`);
  }
  fs.writeFileSync(ENV_PATH, lines.join("\n") + "\n", "utf-8");
}

// GET /api/credentials — returns the names of stored credentials without exposing values
app.get("/api/credentials", (req, res) => {
  const envData = readEnvFile();
  const configured: Record<string, string> = {};
  for (const [key, value] of Object.entries(envData)) {
    if (!value || value.startsWith("MY_") || value.startsWith("YOUR_")) continue;
    configured[key] = "configured";
  }
  return res.json({ credentials: configured });
});

// POST /api/credentials — saves credential key-value pairs
app.post("/api/credentials", (req, res) => {
  try {
    const { credentials } = req.body;
    if (!credentials || typeof credentials !== "object") {
      return res.status(400).json({ error: "credentials object is required." });
    }

    const envData = readEnvFile();
    let updated = 0;
    for (const [key, value] of Object.entries(credentials)) {
      if (typeof key === "string" && typeof value === "string" && value.trim()) {
        envData[key] = value.trim();
        process.env[key] = value.trim();
        updated++;
      }
    }
    writeEnvFile(envData);
    configureAiBackend();
    console.log(`[Credentials] Saved ${updated} credential(s) to .env`);
    return res.json({ success: true, updated });
  } catch (err: any) {
    console.error("[Credentials] Save error:", err);
    return res.status(500).json({ error: err.message || "Failed to save credentials." });
  }
});

// ─── Local Smart Fallback Engine ────────────────────────────────────────────
function localFallback(message: string): { speech: string; action: string; url: string; query?: string } {
  const msg = message.toLowerCase().trim();

  const siteMap: Record<string, string> = {
    google: "https://www.google.com",
    youtube: "https://www.youtube.com",
    amazon: "https://www.amazon.com",
    flipkart: "https://www.flipkart.com",
    github: "https://github.com",
    reddit: "https://www.reddit.com",
    wikipedia: "https://en.wikipedia.org",
    netflix: "https://www.netflix.com",
    twitter: "https://twitter.com",
    x: "https://x.com",
    instagram: "https://www.instagram.com",
    facebook: "https://www.facebook.com",
    linkedin: "https://www.linkedin.com",
    stackoverflow: "https://stackoverflow.com",
    spotify: "https://www.spotify.com",
    whatsapp: "https://web.whatsapp.com",
    chatgpt: "https://chat.openai.com",
    gmail: "https://mail.google.com",
  };

  // Open website commands
  const openMatch = msg.match(/(?:open|go to|launch|show me|navigate to|visit)\s+(.+)/);
  if (openMatch) {
    const siteName = openMatch[1].replace(/[^a-z0-9]/g, "").trim();
    for (const [key, url] of Object.entries(siteMap)) {
      if (siteName.includes(key)) {
        return { speech: `Opening ${key.charAt(0).toUpperCase() + key.slice(1)} for you right now.`, action: "open_url", url };
      }
    }
    const cleanName = openMatch[1].replace(/\s+/g, "").toLowerCase();
    return { speech: `Attempting to open ${openMatch[1]} for you.`, action: "open_url", url: `https://www.${cleanName}.com` };
  }

  // Search commands — use search_and_open action
  const searchMatch = msg.match(/(?:search|search for|find|look up|google)\s+(.+?)(?:\s+on\s+(google|youtube|amazon|flipkart|bing))?$/);
  if (searchMatch) {
    const query = searchMatch[1].trim();
    return {
      speech: `Searching for "${query}" and opening the top result for you.`,
      action: "search_and_open",
      url: "",
      query: query,
    };
  }

  // Identity questions
  if (msg.includes("who are you") || msg.includes("what are you") || msg.includes("your name") || msg.includes("what is sphere")) {
    return { speech: "I am Sphere, your advanced AI voice assistant. I can open any website, search the web and jump to the first result, or just chat. Try it!", action: "none", url: "" };
  }

  // Greetings
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|howdy|sup|what's up|yo)\b/.test(msg)) {
    const greetings = [
      "Hey there! Sphere is online and ready. How can I help you today?",
      "Hello! Welcome to the Sphere voice matrix. What would you like to do?",
      "Hi! I can open websites, search the web, or just chat. What's on your mind?",
    ];
    return { speech: greetings[Math.floor(Math.random() * greetings.length)], action: "none", url: "" };
  }

  // Jokes
  if (msg.includes("joke") || msg.includes("funny") || msg.includes("make me laugh")) {
    const jokes = [
      "Why do programmers prefer dark mode? Because light attracts bugs!",
      "Why was the computer cold? It left its Windows open!",
      "What do you call a computer that sings? A-Dell!",
    ];
    return { speech: jokes[Math.floor(Math.random() * jokes.length)], action: "none", url: "" };
  }

  // Time
  if (msg.includes("what time") || msg.includes("current time") || msg.includes("time now")) {
    const now = new Date();
    return { speech: `The current time is ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`, action: "none", url: "" };
  }

  // Date
  if (msg.includes("what day") || msg.includes("today's date") || msg.includes("current date") || msg.includes("what date")) {
    const now = new Date();
    return { speech: `Today is ${now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}.`, action: "none", url: "" };
  }

  // Math
  const mathMatch = msg.match(/(?:what is|calculate|compute|whats|what's)\s*([\d]+)\s*([+\-*/x×÷])\s*([\d]+)/);
  if (mathMatch) {
    const a = parseFloat(mathMatch[1]);
    const op = mathMatch[2];
    const b = parseFloat(mathMatch[3]);
    let result: number;
    switch (op) {
      case "+": result = a + b; break;
      case "-": result = a - b; break;
      case "*": case "x": case "×": result = a * b; break;
      case "/": case "÷": result = b !== 0 ? a / b : NaN; break;
      default: result = NaN;
    }
    return { speech: isNaN(result) ? "Division by zero is a paradox!" : `The answer is ${result}.`, action: "none", url: "" };
  }

  // Thank you
  if (msg.includes("thank") || msg.includes("thanks") || msg.includes("appreciate")) {
    return { speech: "You are welcome! Let me know if there is anything else.", action: "none", url: "" };
  }

  // Help
  if (msg.includes("help") || msg.includes("what can you do") || msg.includes("capabilities")) {
    return { speech: "I can open websites, search the web and jump to the first result, tell jokes, do math, and more. Try saying search for React documentation!", action: "none", url: "" };
  }

  // Weather
  if (msg.includes("weather")) {
    const locationMatch = msg.match(/weather\s+(?:in|at|for)\s+(.+)/);
    const location = locationMatch ? locationMatch[1] : "my location";
    return { speech: `Searching for weather in ${location}.`, action: "search_and_open", url: "", query: `weather ${location}` };
  }

  // Default
  return {
    speech: `I heard: "${message}". Running in local mode. For full AI, configure an API key in the Credentials panel!`,
    action: "none", url: "",
  };
}

// ─── Gemini AI Handler ──────────────────────────────────────────────────────
async function callGemini(message: string, history: any[], webContext: string): Promise<{ speech: string; action: string; url: string; query?: string }> {
  if (!genai) throw new Error("Gemini AI not initialized");
  const contents: any[] = [];
  for (const msg of history) {
    contents.push({ role: msg.role === "user" ? "user" : "model", parts: [{ text: msg.content }] });
  }
  contents.push({ role: "user", parts: [{ text: message }] });
  const response = await genai.models.generateContent({
    model: "gemini-2.0-flash",
    contents,
    config: { systemInstruction: SYSTEM_PROMPT + webContext, temperature: 0.6, maxOutputTokens: 1024, responseMimeType: "application/json" },
  });
  const text = response.text ?? "";
  console.log("[Gemini Raw Response]:", text);
  try { return JSON.parse(text); } catch { return { speech: text, action: "none", url: "" }; }
}

// ─── Anthropic Claude AI Handler ───────────────────────────────────────────
async function callAnthropic(message: string, history: any[], webContext: string): Promise<{ speech: string; action: string; url: string; query?: string }> {
  if (!ANTHROPIC_API_KEY) throw new Error("Anthropic API key not configured");
  const messagesPayload = [];
  for (const msg of history) { messagesPayload.push({ role: msg.role === "user" ? "user" : "assistant", content: msg.content }); }
  messagesPayload.push({ role: "user", content: message });
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: "claude-3-5-sonnet-20241022", max_tokens: 1024, system: SYSTEM_PROMPT + webContext + "\n\nCRITICAL: Output valid JSON only, no markdown code blocks.", messages: messagesPayload, temperature: 0.6 }),
  });
  if (!response.ok) { const errorText = await response.text(); throw new Error(`Anthropic API Error (${response.status}): ${errorText}`); }
  const data = await response.json();
  const text = data.content?.[0]?.text ?? "";
  console.log("[Anthropic Raw Response]:", text);
  try { const clean = text.replace(/```json\s*([\s\S]*?)\s*```/i, "$1").trim(); return JSON.parse(clean); } catch { return { speech: text, action: "none", url: "" }; }
}

// ─── Groq AI Handler ────────────────────────────────────────────────────────
async function callGroq(message: string, history: any[], webContext: string): Promise<{ speech: string; action: string; url: string; query?: string }> {
  const formattedHistory = (history || []).map((msg: any) => ({ role: msg.role === "user" ? "user" : "assistant", content: msg.content }));
  const messages = [{ role: "system", content: SYSTEM_PROMPT + webContext }, ...formattedHistory, { role: "user", content: message }];
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${GROQ_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages, response_format: { type: "json_object" }, temperature: 0.6, max_tokens: 1024 }),
  });
  if (!response.ok) { const errorText = await response.text(); throw new Error(`Groq API Error (${response.status}): ${errorText}`); }
  const data = await response.json();
  const assistantReply = data.choices[0].message.content;
  try { return JSON.parse(assistantReply); } catch { return { speech: assistantReply, action: "none", url: "" }; }
}

// ─── Main API Route ─────────────────────────────────────────────────────────
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history } = req.body;
    if (!message) return res.status(400).json({ error: "Message is required." });

    // 1. Check for URLs in the message and scrape them
    const urls = extractUrls(message);
    let webContext = "";
    if (urls.length > 0) {
      console.log(`[Sphere Web Scraper] Detected URLs in message:`, urls);
      const scrapedPages = [];
      for (const url of urls) {
        const content = await fetchWebpageContent(url);
        scrapedPages.push(`URL: ${url}\nContent:\n${content}`);
      }
      webContext = "\n\n[USER PROVIDED EXTERNAL WEB PAGE CONTENT]:\n" +
        scrapedPages.join("\n\n---\n\n") +
        "\n\nUse the above webpage content to answer the user's query about the website(s).";
    }

    let result: { speech: string; action: string; url: string; query?: string };

    if (aiMode === "gemini") {
      try { result = await callGemini(message, history || [], webContext); }
      catch (err: any) {
        console.error("[Gemini Error]:", err.message);
        if (ANTHROPIC_API_KEY && ANTHROPIC_API_KEY !== "YOUR_ANTHROPIC_API_KEY_HERE" && ANTHROPIC_API_KEY !== "") {
          try { result = await callAnthropic(message, history || [], webContext); }
          catch (anthropicErr: any) { console.error("[Anthropic Error]:", anthropicErr.message); result = localFallback(message); }
        } else { result = localFallback(message); }
      }
    } else if (aiMode === "anthropic") {
      try { result = await callAnthropic(message, history || [], webContext); }
      catch (err: any) { console.error("[Anthropic Error]:", err.message); result = localFallback(message); }
    } else if (aiMode === "groq") {
      try { result = await callGroq(message, history || [], webContext); }
      catch (err: any) { console.error("[Groq Error]:", err.message); result = localFallback(message); }
    } else {
      result = localFallback(message);
    }

    // 2. If the AI requested search_and_open, perform the Google search now
    if (result.action === "search_and_open" && result.query) {
      console.log(`[Sphere Google Search] Searching for: "${result.query}"`);
      const searchResult = await googleSearchFirstResult(result.query);
      result.url = searchResult.url;
      result.action = "search_and_open";
    }

    return res.json(result);
  } catch (error: any) {
    console.error("Server Error in /api/chat:", error);
    return res.status(500).json({ error: error.message || "Internal server error." });
  }
});

// ─── Serve Vite Files ───────────────────────────────────────────────────────
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => { res.sendFile(path.join(distPath, "index.html")); });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Sphere Server] listening on http://0.0.0.0:${PORT} in ${process.env.NODE_ENV || "development"} mode`);
    console.log(`[Sphere Server] AI Mode: ${aiMode.toUpperCase()}`);
  });
}

startServer();

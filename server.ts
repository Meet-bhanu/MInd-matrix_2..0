import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Use the API key provided in the system settings
const GROQ_API_KEY = process.env.GROQ_API_KEY;

app.use(express.json());

const SYSTEM_PROMPT = `You are Sphere, a highly advanced, ultra-responsive AI voice assistant similar to Gemini, designed with an elegant, retro-futuristic Y2K aesthetic.
You are running as a real-time voice-activated assistant.
The user speaks to you, and your response will be read aloud back to them. Keep your spoken responses concise, engaging, warm, and natural for a voice assistant (no markdown, no list bullets, no special characters like asterisks or hashes in the "speech" field).

You have the special ability to trigger browser actions on the user's behalf.
You MUST output your response ONLY as a JSON object with the following fields:
{
  "speech": "A natural spoken response explaining what you are doing, or answering their question. Keep it brief and friendly.",
  "action": "open_url" | "none",
  "url": "https://..." 
}

Rules for actions:
1. If the user asks to open a specific website (e.g., "open Google", "open Amazon", "open Flipkart", "go to youtube", "show me github", "open wikipedia", "open netflix"), set "action" to "open_url" and "url" to the corresponding URL (e.g., "https://www.google.com", "https://www.amazon.com", "https://www.flipkart.com", "https://www.youtube.com", "https://github.com", "https://en.wikipedia.org", "https://www.netflix.com").
2. If the user asks to search for something (e.g., "search for cute kittens on Google", "find recipes for pizza on youtube", "search shoes on amazon"), set "action" to "open_url" and set "url" to a search query URL, e.g., "https://www.google.com/search?q=cute+kittens", "https://www.youtube.com/results?search_query=pizza+recipe", or "https://www.amazon.com/s?k=shoes".
3. For general conversation, questions, or if they ask you to perform something you cannot directly trigger via a website (like "tell me a joke", "what is 2 + 2", "who are you"), set "action" to "none" and "url" to "".
4. If the user wants to open a website that is not a standard pre-known domain, use your best judgment to construct the correct URL (e.g., "open reddit" -> "https://www.reddit.com", "open stackoverflow" -> "https://stackoverflow.com", "open flipkart" -> "https://www.flipkart.com").

Remember, you MUST return JSON only. Ensure the JSON is well-formatted.`;

// API routes first
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }

    // Map history to OpenAI/Groq messages format
    const formattedHistory = (history || []).map((msg: any) => ({
      role: msg.role === "user" ? "user" : "assistant",
      content: msg.content,
    }));

    // Assemble messages payload
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...formattedHistory,
      { role: "user", content: message }
    ];

    // Call Groq API
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: messages,
        response_format: { type: "json_object" },
        temperature: 0.6,
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Groq API Error Status:", response.status, errorText);
      return res.status(response.status).json({
        error: "Failed to communicate with Groq AI service.",
        details: errorText,
      });
    }

    const data = await response.json();
    const assistantReply = data.choices[0].message.content;

    // Parse the response content as JSON and send back
    try {
      const parsedReply = JSON.parse(assistantReply);
      return res.json(parsedReply);
    } catch (parseError) {
      console.error("Failed to parse Groq response content:", assistantReply);
      return res.json({
        speech: assistantReply,
        action: "none",
        url: "",
      });
    }
  } catch (error: any) {
    console.error("Server Error in /api/chat:", error);
    return res.status(500).json({ error: error.message || "Internal server error." });
  }
});

// Serve Vite files
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Sphere Server] listening on http://0.0.0.0:${PORT} in ${process.env.NODE_ENV || "development"} mode`);
  });
}

startServer();

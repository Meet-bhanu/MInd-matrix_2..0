# 🌐 Sphere AI Assistant - Y2K Voice Matrix Interface

[![Deployment Status](https://img.shields.io/badge/Vercel-Deployed-success?style=flat&logo=vercel&logoColor=white)](https://mind-matrix-2-0-kzj9xhghr-meet-bhanus-projects.vercel.app/)
[![React Version](https://img.shields.io/badge/React-19.0-blue?style=flat&logo=react&logoColor=white)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.0-38bdf8?style=flat&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Google GenAI SDK](https://img.shields.io/badge/Google_GenAI-v2.4-e0a80d?style=flat&logo=google&logoColor=white)](https://ai.google.dev/)

**Sphere** is a retro-futuristic, Y2K-themed autonomous AI voice assistant designed with a classic Windows 2000 aesthetic. Featuring real-time speech recognition, voice synthesis, a reactive microphone audio visualizer orb, and an autonomous browser co-pilot, Sphere brings a high-performance voice-driven matrix interface straight to your browser.

> 🚀 **Live Demo:** [Sphere AI Matrix on Vercel](https://mind-matrix-2-0-kzj9xhghr-meet-bhanus-projects.vercel.app/)

---

## ✨ Features

- **📺 Retro-Futuristic Y2K UI:** Fully loaded theme with a classic teal background (`#008080`), system status bars, window beveled frames, glass-styled buttons, and interactive credentials windows.
- **🎙️ Real-time Voice Interaction:** Integrated with the **Web Speech API** for high-precision local speech recognition.
- **🗣️ Dynamic Text-To-Speech (TTS):** Customized vocal outputs with slider controls for **Rate**, **Pitch**, and **Voice selection**, plus an **Auto-Loop/Continuous Listening** toggle.
- **🔮 Interactive Reactive Orb:** An animated audio visualizer widget that dynamically scales and pulses based on the real-time microphone input frequency (leveraging Web Audio API `AudioContext` and `AnalyserNode`).
- **🤖 Multi-Engine Backend:** Seamlessly switches between:
  - **Google Gemini** (`gemini-2.0-flash`) via the new `@google/genai` SDK.
  - **Anthropic Claude** (`claude-3-5-sonnet-20241022`).
  - **Groq AI** (`llama-3.3-70b-versatile`).
  - **Smart Local Fallback:** An offline regex-driven command engine for jokes, math, date, time, and basic navigation.
- **🧭 Self-Directed Web Co-pilot (Actions):** 
  - `open_url`: Instruct the assistant to instantly open web portals (e.g. "open GitHub").
  - `search_and_open`: Sphere queries Google search, crawls the page, extracts the first non-Google match, and automatically opens that website.
- **🕷️ Context-Aware Web Scraper:** Provide links inside your queries; Sphere will scrape the raw text content and feed it directly into the AI context window, allowing you to ask questions about online documents.
- **🔐 Live Credentials Panel:** Safely enter and load your API keys on-the-fly, persisting keys to your local configuration.

---

## 🛠️ Technology Stack

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, Motion (Framer Motion v12), Lucide React.
- **Backend Server:** Express.js, TypeScript, tsx, Node Fetch.
- **Serverless / Deploy:** Vercel serverless configuration (`api/*.ts` routes & static page router).

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** (v18 or higher recommended)
- **NPM** or **Yarn**

### Installation

1. Clone this repository to your local machine:
   ```bash
   git clone https://github.com/Meet-bhanu/MInd-matrix_2..0.git
   cd MInd-matrix_2..0
   ```

2. Install all project dependencies:
   ```bash
   npm install
   ```

3. Setup environment variables:
   Create a `.env` file in the root directory (or rename `.env.example` to `.env`):
   ```env
   GEMINI_API_KEY="your_gemini_api_key"
   ANTHROPIC_API_KEY="your_anthropic_api_key"
   GROQ_API_KEY="your_groq_api_key"
   ```
   *Note: If no API keys are provided in `.env`, Sphere will run using the offline **Smart Local Fallback** engine. You can also add keys directly using the **Credentials** panel in the app.*

### Development

Run the development server (runs both Vite frontend middleware and the API backend on Express):
```bash
npm run dev
```
Open `http://localhost:3000` in your web browser.

### Production Build

Build the static client and bundle the Express server:
```bash
npm run build
```
Start the compiled production bundle:
```bash
npm start
```

---

## 📐 Project Architecture

```
MInd-matrix_2..0/
├── api/                   # Vercel Serverless Functions
│   ├── chat.ts            # Main chat processor endpoint
│   └── credentials.ts     # Save/read credentials endpoint
├── src/                   # React Frontend App
│   ├── components/        # UI components (Orb, Logs, Credentials)
│   ├── utils/             # Sound chimes and helpers
│   ├── App.tsx            # Main application layout and state
│   ├── main.tsx           # React bootstrap element
│   └── index.css          # Tailwind design configurations
├── server.ts              # Local Express development server
├── package.json           # Scripts and dependencies config
├── tsconfig.json          # TypeScript project configurations
├── vercel.json            # Vercel deployment routing configurations
└── vite.config.ts         # Vite bundler options
```

---

## 📦 Deployment to Vercel

This repository is pre-configured to build and deploy straight to **Vercel**:

1. Install the Vercel CLI: `npm i -g vercel`
2. Run the deployment setup command in the project directory:
   ```bash
   vercel
   ```
3. Add your production environment variables (e.g. `GEMINI_API_KEY`) inside the Vercel Dashboard under **Project Settings > Environment Variables**.

---

## 📜 License

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.

# 🖱️ Mini Cursor — AI Website Builder

An AI-powered website builder agent that generates and serves complete, production-ready websites locally using **Google Gemini AI** and simple shell tools.

---

## 🚀 What It Does

Just describe what you want — Mini Cursor will:
1. Create a project folder
2. Write complete HTML/CSS/JS files
3. Start a local server automatically
4. Give you a live link at `http://localhost:8000`

---

## 🧠 Powered By

- **Google Gemini** (`gemini-3-flash-preview`) with thinking enabled
- **Node.js** with native `fs`, `child_process`, `readline`
- **Python HTTP server** for instant local hosting

---

## 📦 Installation

```bash
# Clone the repo
git clone https://github.com/your-username/mini-cursor.git
cd mini-cursor

# Install dependencies
npm install @google/genai
```

---

## ⚙️ Setup

1. Open `index.js`
2. Replace the API key placeholder:
```js
const ai = new GoogleGenAI({ apiKey: "YOUR_GEMINI_API_KEY" });
```
3. Get your free API key at: [aistudio.google.com](https://aistudio.google.com)

---

## ▶️ Usage

```bash
node index.js
```

Then type your request when prompted:

```
📝 What would you like me to build? > a calculator app with dark theme
```

The agent will build and launch it automatically:
```
✅ Done! Open http://localhost:8000 in your browser.
```

---

## 🛠️ Tools Available to the Agent

| Tool | Description |
|------|-------------|
| `executableCommand` | Runs shell commands (mkdir, start server, etc.) |
| `writeFile` | Writes complete file content reliably |

---

## 📁 Project Structure

```
mini-cursor/
│
├── index.js          # Main agent script
├── package.json      # Node dependencies
└── README.md         # Documentation
```

---

## 🔄 How the Agent Loop Works

```
User Input
    ↓
Gemini thinks (thinkingLevel: LOW)
    ↓
Calls tools (executableCommand / writeFile)
    ↓
Reads tool results
    ↓
Repeats until website is ready (max 30 iterations)
    ↓
Outputs: http://localhost:8000
```

---

## 💡 Example Prompts

```
a todo app with local storage
a portfolio landing page with animations
a weather dashboard UI
a quiz app with 5 questions
a countdown timer with sound
```

---

## ⚠️ Requirements

- Node.js v18+
- Python 3 (for local server)
- Gemini API Key

---

## 👤 Author

**Omm Prakash**  
GitHub: [@ommprakash](https://github.com/ommprakash)

# ♛ Queen Chess — AI Arena

A full-stack chess game where you can play against local AI models or watch bots battle each other.  
Powered by **Ollama** (local LLMs), **LangChain**, **python-chess**, **Flask**, **Vite + React + TypeScript**, and **SQLite**.

---

## Architecture

```
chess-queen/
├── backend/
│   ├── app.py           # Flask REST API
│   ├── bot_engine.py    # LangChain + Ollama chess bot
│   ├── requirements.txt
│   └── chess.db         # SQLite (auto-created)
├── frontend/
│   ├── src/
│   │   ├── App.tsx              # Main app
│   │   ├── App.css              # Dark luxury theme
│   │   ├── components/
│   │   │   ├── ChessBoard.tsx   # Interactive board
│   │   │   ├── GameInfo.tsx     # Player info + controls
│   │   │   ├── MoveList.tsx     # Move history + reasoning
│   │   │   └── NewGameModal.tsx # Game creation
│   │   ├── store/
│   │   │   └── gameStore.ts     # Zustand state management
│   │   ├── types/index.ts
│   │   └── utils/api.ts
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
└── package.json
```

---

## Prerequisites

### 1. Install Ollama (free local LLMs)

```bash
# macOS / Linux
curl -fsSL https://ollama.com/install.sh | sh

# Windows: download from https://ollama.com/download
```

### 2. Pull at least one model

```bash
# Fast & good for chess (recommended)
ollama pull llama3
ollama pull mistral

# Other options
ollama pull phi3
ollama pull gemma2
ollama pull neural-chat
ollama pull codellama
```

### 3. Python 3.10+

```bash
python --version  # needs 3.10+
```

### 4. Node.js 18+

```bash
node --version  # needs 18+
```

---

## Installation & Running

### Option A — One command (with concurrently)

```bash
# From chess-queen/ root:
npm install           # installs concurrently
npm run setup         # installs frontend deps
npm start             # starts both backend + frontend
```

### Option B — Two terminals

**Terminal 1 — Backend:**
```bash
cd backend
pip install -r requirements.txt
python app.py
# → http://localhost:5000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

Open **http://localhost:3000** in your browser.

---

## How It Works

### Bot Engine (`bot_engine.py`)

1. **LangChain + Ollama** — Sends the current board position (FEN), legal moves, and move history to the chosen Ollama model.
2. The LLM responds with JSON: `{"move": "e4", "reasoning": "Controls center"}`.
3. The engine validates the move against `python-chess`. If illegal or unparseable, it falls back to a smart random move (prefers captures > center > random).

### Game Modes

| Mode | Description |
|------|-------------|
| **Human vs Bot** | You play as white or black; the bot plays the other side using your chosen Ollama model |
| **Bot vs Bot** | Two different models play each other; you watch with configurable speed (0.5s – 10s per move) |

### Database (SQLite)

- **`games`** — Game metadata, FEN, result, mode, players
- **`moves`** — Every move with SAN, UCI, FEN after, and bot reasoning
- **`bot_sessions`** — Controls bot-vs-bot auto-play state

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/models` | List available Ollama models |
| GET | `/api/games` | List recent games |
| POST | `/api/games` | Create new game |
| GET | `/api/games/:id` | Get game state + moves |
| POST | `/api/games/:id/move` | Submit human move (UCI) |
| POST | `/api/games/:id/bot-move` | Trigger one bot move |
| POST | `/api/games/:id/start-bot-vs-bot` | Start auto-play loop |
| POST | `/api/games/:id/stop-bot-vs-bot` | Pause auto-play |
| GET | `/api/games/:id/moves` | Get move history |

---

## Troubleshooting

**"No models available" in the UI**
→ Make sure Ollama is running: `ollama serve` and you've pulled a model.

**Bot always plays random moves**
→ Ollama is not running or the model name is wrong. Check terminal logs.

**CORS errors**
→ Make sure the backend is on port 5000 and frontend on 3000. The Vite proxy handles `/api` automatically.

**Bot is very slow**
→ LLMs can be slow on CPU. Try `phi3` or `gemma2:2b` for faster responses, or increase the delay slider.

---

## Customization

- **Add models**: Any model in `ollama list` will appear automatically in the UI.
- **Tune prompts**: Edit `bot_engine.py` → `_build_prompt()` to give models better chess instructions.
- **Board theme**: Edit `customDarkSquareStyle` / `customLightSquareStyle` in `ChessBoard.tsx`.

"""
Queen Chess Game - Flask Backend
Uses python-chess for game logic, LangChain + Ollama for AI bot engine
"""

import json
import sqlite3
import threading
import time
import uuid
from datetime import datetime
from pathlib import Path

import chess
import chess.pgn
from flask import Flask, jsonify, request
from flask import Response

from bot_engine import ChessBotEngine

app = Flask(__name__)

# ── CORS (manual, no flask-cors needed) ──────────────────────────────────────
@app.after_request
def add_cors(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    return response

@app.before_request
def handle_options():
    if request.method == "OPTIONS":
        return Response(status=200)

# ── DATABASE ──────────────────────────────────────────────────────────────────
DB_PATH = Path(__file__).parent / "chess.db"

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS games (
            id TEXT PRIMARY KEY,
            mode TEXT NOT NULL,          -- 'human_vs_bot' | 'bot_vs_bot'
            white_player TEXT NOT NULL,  -- 'human' | model name
            black_player TEXT NOT NULL,
            fen TEXT NOT NULL,
            pgn TEXT DEFAULT '',
            status TEXT DEFAULT 'active', -- 'active' | 'finished' | 'draw'
            result TEXT DEFAULT '',       -- '1-0' | '0-1' | '1/2-1/2'
            human_color TEXT DEFAULT 'white',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS moves (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            game_id TEXT NOT NULL,
            move_number INTEGER NOT NULL,
            color TEXT NOT NULL,
            uci TEXT NOT NULL,
            san TEXT NOT NULL,
            fen_after TEXT NOT NULL,
            reasoning TEXT DEFAULT '',
            timestamp TEXT NOT NULL,
            FOREIGN KEY (game_id) REFERENCES games(id)
        );

        CREATE TABLE IF NOT EXISTS bot_sessions (
            game_id TEXT PRIMARY KEY,
            is_running INTEGER DEFAULT 0,
            delay_ms INTEGER DEFAULT 2000
        );
    """)
    conn.commit()
    conn.close()

init_db()

# ── BOT ENGINE (singleton per game) ──────────────────────────────────────────
bot_engine = ChessBotEngine()
bot_vs_bot_threads = {}   # game_id -> Thread

# ── HELPERS ──────────────────────────────────────────────────────────────────
def now_iso():
    from datetime import timezone
    return datetime.now(timezone.utc).isoformat()

def game_to_dict(row, moves=None):
    g = dict(row)
    if moves is not None:
        g["moves"] = [dict(m) for m in moves]
    return g

def get_available_models():
    """Try to get models from Ollama, fall back to defaults."""
    try:
        import requests as req
        r = req.get("http://localhost:11434/api/tags", timeout=2)
        if r.status_code == 200:
            models = [m["name"] for m in r.json().get("models", [])]
            return models if models else ["llama3", "mistral", "phi3", "gemma2"]
    except Exception:
        pass
    return ["llama3", "mistral", "phi3", "gemma2", "codellama", "neural-chat"]

# ── API ROUTES ────────────────────────────────────────────────────────────────

@app.route("/api/models", methods=["GET"])
def list_models():
    """Return available Ollama models."""
    models = get_available_models()
    return jsonify({"models": models})

@app.route("/api/games", methods=["GET"])
def list_games():
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM games ORDER BY created_at DESC LIMIT 20"
    ).fetchall()
    conn.close()
    return jsonify({"games": [dict(r) for r in rows]})

@app.route("/api/games", methods=["POST"])
def create_game():
    """Create a new game (human_vs_bot or bot_vs_bot)."""
    data = request.json
    mode = data.get("mode", "human_vs_bot")        # 'human_vs_bot' | 'bot_vs_bot'
    white_model = data.get("white_model", "llama3")
    black_model = data.get("black_model", "mistral")
    human_color = data.get("human_color", "white")  # only for human_vs_bot
    delay_ms = int(data.get("delay_ms", 2000))

    board = chess.Board()
    game_id = str(uuid.uuid4())

    if mode == "human_vs_bot":
        white_player = "human" if human_color == "white" else white_model
        black_player = "human" if human_color == "black" else black_model
    else:
        white_player = white_model
        black_player = black_model
        human_color = None

    conn = get_db()
    conn.execute(
        """INSERT INTO games (id, mode, white_player, black_player, fen, status,
           human_color, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?)""",
        (game_id, mode, white_player, black_player, board.fen(),
         "active", human_color, now_iso(), now_iso())
    )
    conn.execute(
        "INSERT INTO bot_sessions (game_id, is_running, delay_ms) VALUES (?,?,?)",
        (game_id, 0, delay_ms)
    )
    conn.commit()
    conn.close()

    return jsonify({"game_id": game_id, "fen": board.fen(), "mode": mode})

@app.route("/api/games/<game_id>", methods=["GET"])
def get_game(game_id):
    conn = get_db()
    game = conn.execute("SELECT * FROM games WHERE id=?", (game_id,)).fetchone()
    if not game:
        return jsonify({"error": "Game not found"}), 404
    moves = conn.execute(
        "SELECT * FROM moves WHERE game_id=? ORDER BY move_number, color",
        (game_id,)
    ).fetchall()
    session = conn.execute(
        "SELECT * FROM bot_sessions WHERE game_id=?", (game_id,)
    ).fetchone()
    conn.close()

    result = game_to_dict(game, moves)
    if session:
        result["is_running"] = bool(session["is_running"])
        result["delay_ms"] = session["delay_ms"]
    return jsonify(result)

@app.route("/api/games/<game_id>/move", methods=["POST"])
def human_move(game_id):
    """Accept a human move (UCI format)."""
    data = request.json
    uci = data.get("move")

    conn = get_db()
    game = conn.execute("SELECT * FROM games WHERE id=?", (game_id,)).fetchone()
    if not game:
        conn.close()
        return jsonify({"error": "Game not found"}), 404
    if game["status"] != "active":
        conn.close()
        return jsonify({"error": "Game is over"}), 400

    board = chess.Board(game["fen"])

    try:
        move = chess.Move.from_uci(uci)
        if move not in board.legal_moves:
            conn.close()
            return jsonify({"error": "Illegal move"}), 400
    except Exception:
        conn.close()
        return jsonify({"error": "Invalid move format"}), 400

    san = board.san(move)
    board.push(move)

    move_count = conn.execute(
        "SELECT COUNT(*) FROM moves WHERE game_id=?", (game_id,)
    ).fetchone()[0]

    conn.execute(
        """INSERT INTO moves (game_id, move_number, color, uci, san, fen_after, reasoning, timestamp)
           VALUES (?,?,?,?,?,?,?,?)""",
        (game_id, move_count + 1,
         "white" if not board.turn else "black",   # color that just moved
         uci, san, board.fen(), "Human move", now_iso())
    )

    status, result = _check_game_over(board)
    conn.execute(
        "UPDATE games SET fen=?, status=?, result=?, updated_at=? WHERE id=?",
        (board.fen(), status, result, now_iso(), game_id)
    )
    conn.commit()
    conn.close()

    return jsonify({
        "fen": board.fen(),
        "san": san,
        "status": status,
        "result": result,
        "turn": "white" if board.turn == chess.WHITE else "black"
    })

@app.route("/api/games/<game_id>/bot-move", methods=["POST"])
def trigger_bot_move(game_id):
    """Trigger a single bot move (for human_vs_bot mode)."""
    conn = get_db()
    game = conn.execute("SELECT * FROM games WHERE id=?", (game_id,)).fetchone()
    if not game:
        conn.close()
        return jsonify({"error": "Game not found"}), 404
    if game["status"] != "active":
        conn.close()
        return jsonify({"error": "Game is over"}), 400

    board = chess.Board(game["fen"])
    color_turn = "white" if board.turn == chess.WHITE else "black"
    model = game["white_player"] if color_turn == "white" else game["black_player"]

    # Get move history for context
    moves_rows = conn.execute(
        "SELECT san FROM moves WHERE game_id=? ORDER BY move_number",
        (game_id,)
    ).fetchall()
    move_history = [r["san"] for r in moves_rows]
    conn.close()

    # Ask bot engine
    uci, reasoning = bot_engine.get_move(board, model, move_history)

    conn = get_db()
    # Re-fetch board state
    game = conn.execute("SELECT * FROM games WHERE id=?", (game_id,)).fetchone()
    board = chess.Board(game["fen"])

    move = chess.Move.from_uci(uci)
    san = board.san(move)
    board.push(move)

    move_count = conn.execute(
        "SELECT COUNT(*) FROM moves WHERE game_id=?", (game_id,)
    ).fetchone()[0]

    conn.execute(
        """INSERT INTO moves (game_id, move_number, color, uci, san, fen_after, reasoning, timestamp)
           VALUES (?,?,?,?,?,?,?,?)""",
        (game_id, move_count + 1, color_turn, uci, san, board.fen(), reasoning, now_iso())
    )

    status, result = _check_game_over(board)
    conn.execute(
        "UPDATE games SET fen=?, status=?, result=?, updated_at=? WHERE id=?",
        (board.fen(), status, result, now_iso(), game_id)
    )
    conn.commit()
    conn.close()

    return jsonify({
        "fen": board.fen(),
        "san": san,
        "uci": uci,
        "reasoning": reasoning,
        "model": model,
        "status": status,
        "result": result,
        "turn": "white" if board.turn == chess.WHITE else "black"
    })

@app.route("/api/games/<game_id>/start-bot-vs-bot", methods=["POST"])
def start_bot_vs_bot(game_id):
    """Start auto-playing bot vs bot loop."""
    data = request.json or {}
    delay_ms = int(data.get("delay_ms", 2000))

    conn = get_db()
    game = conn.execute("SELECT * FROM games WHERE id=?", (game_id,)).fetchone()
    if not game:
        conn.close()
        return jsonify({"error": "Game not found"}), 404

    conn.execute(
        "UPDATE bot_sessions SET is_running=1, delay_ms=? WHERE game_id=?",
        (delay_ms, game_id)
    )
    conn.commit()
    conn.close()

    if game_id not in bot_vs_bot_threads or not bot_vs_bot_threads[game_id].is_alive():
        t = threading.Thread(target=_bot_vs_bot_loop, args=(game_id,), daemon=True)
        bot_vs_bot_threads[game_id] = t
        t.start()

    return jsonify({"status": "started"})

@app.route("/api/games/<game_id>/stop-bot-vs-bot", methods=["POST"])
def stop_bot_vs_bot(game_id):
    conn = get_db()
    conn.execute("UPDATE bot_sessions SET is_running=0 WHERE game_id=?", (game_id,))
    conn.commit()
    conn.close()
    return jsonify({"status": "stopped"})

@app.route("/api/games/<game_id>/moves", methods=["GET"])
def get_moves(game_id):
    conn = get_db()
    moves = conn.execute(
        "SELECT * FROM moves WHERE game_id=? ORDER BY move_number",
        (game_id,)
    ).fetchall()
    conn.close()
    return jsonify({"moves": [dict(m) for m in moves]})

# ── INTERNAL HELPERS ──────────────────────────────────────────────────────────

def _check_game_over(board: chess.Board):
    if board.is_checkmate():
        winner = "black" if board.turn == chess.WHITE else "white"
        result = "0-1" if winner == "black" else "1-0"
        return "finished", result
    if board.is_stalemate() or board.is_insufficient_material() or \
       board.is_seventyfive_moves() or board.is_fivefold_repetition():
        return "draw", "1/2-1/2"
    return "active", ""

def _bot_vs_bot_loop(game_id: str):
    """Background thread: plays moves for both bots until game over or stopped."""
    while True:
        conn = get_db()
        session = conn.execute(
            "SELECT * FROM bot_sessions WHERE game_id=?", (game_id,)
        ).fetchone()
        game = conn.execute("SELECT * FROM games WHERE id=?", (game_id,)).fetchone()
        conn.close()

        if not session or not session["is_running"]:
            break
        if not game or game["status"] != "active":
            _stop_session(game_id)
            break

        board = chess.Board(game["fen"])
        color_turn = "white" if board.turn == chess.WHITE else "black"
        model = game["white_player"] if color_turn == "white" else game["black_player"]

        conn = get_db()
        moves_rows = conn.execute(
            "SELECT san FROM moves WHERE game_id=? ORDER BY move_number",
            (game_id,)
        ).fetchall()
        move_history = [r["san"] for r in moves_rows]
        conn.close()

        try:
            uci, reasoning = bot_engine.get_move(board, model, move_history)
        except Exception as e:
            print(f"[BotLoop] Error getting move: {e}")
            time.sleep(2)
            continue

        conn = get_db()
        game = conn.execute("SELECT * FROM games WHERE id=?", (game_id,)).fetchone()
        board = chess.Board(game["fen"])
        move = chess.Move.from_uci(uci)
        if move not in board.legal_moves:
            conn.close()
            time.sleep(1)
            continue

        san = board.san(move)
        board.push(move)

        move_count = conn.execute(
            "SELECT COUNT(*) FROM moves WHERE game_id=?", (game_id,)
        ).fetchone()[0]

        conn.execute(
            """INSERT INTO moves (game_id, move_number, color, uci, san, fen_after, reasoning, timestamp)
               VALUES (?,?,?,?,?,?,?,?)""",
            (game_id, move_count + 1, color_turn, uci, san, board.fen(), reasoning, now_iso())
        )

        status, result = _check_game_over(board)
        conn.execute(
            "UPDATE games SET fen=?, status=?, result=?, updated_at=? WHERE id=?",
            (board.fen(), status, result, now_iso(), game_id)
        )
        conn.commit()
        conn.close()

        if status != "active":
            _stop_session(game_id)
            break

        delay = (session["delay_ms"] or 2000) / 1000.0
        time.sleep(delay)

def _stop_session(game_id):
    conn = get_db()
    conn.execute("UPDATE bot_sessions SET is_running=0 WHERE game_id=?", (game_id,))
    conn.commit()
    conn.close()

# ── MAIN ──────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("♛ Queen Chess Game Backend starting on http://localhost:5000")
    app.run(debug=True, port=5000, threaded=True)

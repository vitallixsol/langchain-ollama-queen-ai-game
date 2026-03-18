"""
Chess Bot Engine
Uses LangChain + Ollama to get chess moves from local LLMs.
Falls back to a random legal move if the model fails.
"""

import random
import re
import chess


class ChessBotEngine:
    """
    Wraps LangChain's Ollama integration to ask local LLMs for chess moves.
    Falls back gracefully to random legal moves if Ollama is unavailable.
    """

    def __init__(self):
        self._llm_cache: dict = {}  # model_name -> LLM instance

    def _get_llm(self, model_name: str):
        """Lazy-load LangChain Ollama LLM, cache per model."""
        if model_name not in self._llm_cache:
            try:
                # Bypass any system HTTP proxy for localhost connections.
                # Windows corporate/VPN proxies often intercept 127.0.0.1 traffic
                # and cause 'ProxyError: Remote end closed connection' errors.
                import os
                for var in ("HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"):
                    os.environ.pop(var, None)
                os.environ.setdefault("NO_PROXY", "localhost,127.0.0.1")
                os.environ.setdefault("no_proxy", "localhost,127.0.0.1")

                from langchain_ollama import OllamaLLM
                llm = OllamaLLM(model=model_name, temperature=0.3, timeout=30)
                self._llm_cache[model_name] = llm
            except ImportError:
                # Fallback to legacy package if langchain-ollama not installed yet
                try:
                    import warnings
                    with warnings.catch_warnings():
                        warnings.simplefilter("ignore")
                        from langchain_community.llms import Ollama
                    llm = Ollama(model=model_name, temperature=0.3, timeout=30)
                    self._llm_cache[model_name] = llm
                except Exception as e:
                    print(f"[BotEngine] Could not load Ollama/{model_name}: {e}")
                    self._llm_cache[model_name] = None
            except Exception as e:
                print(f"[BotEngine] Could not load Ollama/{model_name}: {e}")
                self._llm_cache[model_name] = None
        return self._llm_cache[model_name]

    def _build_prompt(self, board: chess.Board, move_history: list[str]) -> str:
        legal_moves = [board.san(m) for m in board.legal_moves]
        color = "White" if board.turn == chess.WHITE else "Black"
        pgn_line = " ".join(
            f"{(i // 2) + 1}.{'.' if i % 2 else ''} {san}"
            for i, san in enumerate(move_history)
        ) if move_history else "(game just started)"

        return f"""You are a chess engine. Choose the best legal chess move for {color}.

Current position (FEN): {board.fen()}
Game moves so far: {pgn_line}
Legal moves available: {', '.join(legal_moves[:30])}{'...' if len(legal_moves) > 30 else ''}

Instructions:
- Respond with ONLY a JSON object on a single line
- Format: {{"move": "<SAN_MOVE>", "reasoning": "<1 sentence why>"}}
- The move MUST be one of the legal moves listed above
- Example: {{"move": "e4", "reasoning": "Controls the center."}}

Your response:"""

    def get_move(self, board: chess.Board, model: str, move_history: list[str]) -> tuple[str, str]:
        """
        Returns (uci_move, reasoning).
        Tries LangChain/Ollama first, falls back to random legal move.
        """
        llm = self._get_llm(model)
        if llm is not None:
            try:
                prompt = self._build_prompt(board, move_history)
                response = llm.invoke(prompt)
                uci, reasoning = self._parse_response(board, response)
                if uci:
                    return uci, reasoning
            except Exception as e:
                print(f"[BotEngine] LLM error ({model}): {e}")

        # Fallback: pick a smart-ish random move
        return self._fallback_move(board), f"[Fallback] {model} unavailable – random move chosen."

    def _parse_response(self, board: chess.Board, response: str) -> tuple[str | None, str]:
        """Extract move from LLM JSON response."""
        import json

        # Try to find JSON block
        json_match = re.search(r'\{[^}]+\}', response, re.DOTALL)
        if json_match:
            try:
                data = json.loads(json_match.group())
                san_str = data.get("move", "").strip()
                reasoning = data.get("reasoning", "")
                uci = self._san_to_uci(board, san_str)
                if uci:
                    return uci, reasoning
            except (json.JSONDecodeError, KeyError):
                pass

        # Try to extract SAN from plain text
        words = response.strip().split()
        for word in words:
            word = word.strip('.,;:"\'')
            uci = self._san_to_uci(board, word)
            if uci:
                return uci, f"Extracted from: {response[:100]}"

        return None, ""

    def _san_to_uci(self, board: chess.Board, san: str) -> str | None:
        """Convert SAN move string to UCI, validating against legal moves."""
        san = san.strip()
        if not san:
            return None
        try:
            move = board.parse_san(san)
            if move in board.legal_moves:
                return move.uci()
        except Exception:
            pass
        # Try UCI directly
        try:
            move = chess.Move.from_uci(san)
            if move in board.legal_moves:
                return move.uci()
        except Exception:
            pass
        return None

    def _fallback_move(self, board: chess.Board) -> str:
        """Choose a pseudo-intelligent fallback: prefer captures, then center, then random."""
        legal = list(board.legal_moves)
        if not legal:
            return ""

        # Prefer captures
        captures = [m for m in legal if board.is_capture(m)]
        if captures:
            return random.choice(captures).uci()

        # Prefer center squares
        center = {chess.E4, chess.E5, chess.D4, chess.D5}
        center_moves = [m for m in legal if m.to_square in center]
        if center_moves:
            return random.choice(center_moves).uci()

        return random.choice(legal).uci()

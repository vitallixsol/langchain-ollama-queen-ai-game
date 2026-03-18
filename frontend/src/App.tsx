import { useState, useEffect } from 'react'
import { useGameStore } from './store/gameStore'
import ChessBoard from './components/ChessBoard'
import MoveList from './components/MoveList'
import GameInfo from './components/GameInfo'
import NewGameModal from './components/NewGameModal'
import './App.css'

export default function App() {
  const {
    currentGame,
    moves,
    lastReasoning,
    error,
    startBotVsBot,
    stopBotVsBot,
    reset,
    loadModels,
  } = useGameStore()

  const [showModal, setShowModal] = useState(false)
  const [delayMs, setDelayMs] = useState(2000)

  useEffect(() => {
    loadModels()
  }, [])

  const handleNewGame = () => {
    reset()
    setShowModal(true)
  }

  const handleStart = async () => {
    await startBotVsBot(delayMs)
  }

  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <div className="header-brand">
          <span className="brand-icon">♛</span>
          <span className="brand-name">Queen Chess</span>
          <span className="brand-sub">AI Arena</span>
        </div>
        <div className="header-actions">
          {currentGame && (
            <button className="btn-outline" onClick={handleNewGame}>
              + New Game
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="app-main">
        {!currentGame ? (
          /* Landing */
          <div className="landing">
            <div className="landing-glow" />
            <div className="landing-content">
              <div className="landing-icon">♛</div>
              <h1 className="landing-title">Queen Chess</h1>
              <p className="landing-subtitle">
                Play against local AI models or watch them battle each other.
                <br />Powered by <strong>Ollama</strong> + <strong>LangChain</strong>.
              </p>
              <button className="btn-start" onClick={() => setShowModal(true)}>
                Start Playing
              </button>
              <div className="landing-features">
                <div className="feature">
                  <span>👤</span>
                  <span>Human vs Bot</span>
                </div>
                <div className="feature">
                  <span>🤖</span>
                  <span>Bot vs Bot spectate</span>
                </div>
                <div className="feature">
                  <span>🧠</span>
                  <span>Any Ollama model</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Game View */
          <div className="game-layout">
            {/* Left: Game info + Move list */}
            <aside className="game-sidebar left-sidebar">
              <GameInfo
                game={currentGame}
                onStartBotVsBot={handleStart}
                onStopBotVsBot={stopBotVsBot}
              />
              {currentGame.mode === 'bot_vs_bot' && currentGame.status === 'active' && !currentGame.is_running && (
                <div className="delay-control">
                  <label>Delay: {delayMs / 1000}s per move</label>
                  <input
                    type="range"
                    min={500} max={8000} step={500}
                    value={delayMs}
                    onChange={e => setDelayMs(Number(e.target.value))}
                  />
                </div>
              )}
            </aside>

            {/* Center: Board */}
            <section className="game-center">
              {error && (
                <div className="error-banner">
                  ⚠ {error}
                  <button onClick={() => useGameStore.getState().setError(null)}>✕</button>
                </div>
              )}

              {/* Black player label */}
              <div className="player-label black">
                <span className="piece-icon">♚</span>
                <span>{currentGame.black_player}</span>
              </div>

              <ChessBoard />

              {/* White player label */}
              <div className="player-label white">
                <span className="piece-icon">♔</span>
                <span>{currentGame.white_player}</span>
              </div>

              {currentGame.status !== 'active' && (
                <div className="game-over-banner">
                  {currentGame.status === 'finished'
                    ? `Game Over — ${currentGame.result === '1-0' ? '♔ White wins!' : '♚ Black wins!'}`
                    : '½ Draw!'
                  }
                  <button onClick={handleNewGame}>Play Again</button>
                </div>
              )}
            </section>

            {/* Right: Move list */}
            <aside className="game-sidebar right-sidebar">
              <MoveList moves={moves} lastReasoning={lastReasoning} />
            </aside>
          </div>
        )}
      </main>

      {showModal && (
        <NewGameModal onClose={() => setShowModal(false)} />
      )}
    </div>
  )
}

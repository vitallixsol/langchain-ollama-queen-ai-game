import { useState, useEffect } from 'react'
import { useGameStore } from '../store/gameStore'
import type { GameMode, PlayerColor } from '../types'

interface Props {
  onClose: () => void
}

export default function NewGameModal({ onClose }: Props) {
  const { models, loadModels, createGame } = useGameStore()
  const [mode, setMode] = useState<GameMode>('human_vs_bot')
  const [humanColor, setHumanColor] = useState<PlayerColor>('white')
  const [whiteModel, setWhiteModel] = useState('')
  const [blackModel, setBlackModel] = useState('')
  const [delayMs, setDelayMs] = useState(2000)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadModels()
  }, [])

  useEffect(() => {
    if (models.length > 0) {
      setWhiteModel(models[0])
      setBlackModel(models[Math.min(1, models.length - 1)])
    }
  }, [models])

  const handleCreate = async () => {
    setLoading(true)
    await createGame({
      mode,
      white_model: mode === 'human_vs_bot' ? (humanColor === 'black' ? whiteModel : whiteModel) : whiteModel,
      black_model: mode === 'human_vs_bot' ? (humanColor === 'white' ? blackModel : blackModel) : blackModel,
      human_color: mode === 'human_vs_bot' ? humanColor : undefined,
      delay_ms: delayMs,
    })
    setLoading(false)
    onClose()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>♛ New Game</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {/* Mode Selection */}
          <div className="field-group">
            <label>Game Mode</label>
            <div className="btn-toggle">
              <button
                className={mode === 'human_vs_bot' ? 'active' : ''}
                onClick={() => setMode('human_vs_bot')}
              >
                👤 Human vs Bot
              </button>
              <button
                className={mode === 'bot_vs_bot' ? 'active' : ''}
                onClick={() => setMode('bot_vs_bot')}
              >
                🤖 Bot vs Bot
              </button>
            </div>
          </div>

          {/* Human vs Bot options */}
          {mode === 'human_vs_bot' && (
            <>
              <div className="field-group">
                <label>Play as</label>
                <div className="btn-toggle">
                  <button
                    className={humanColor === 'white' ? 'active' : ''}
                    onClick={() => setHumanColor('white')}
                  >
                    ♔ White
                  </button>
                  <button
                    className={humanColor === 'black' ? 'active' : ''}
                    onClick={() => setHumanColor('black')}
                  >
                    ♚ Black
                  </button>
                </div>
              </div>

              <div className="field-group">
                <label>Bot Model</label>
                <select
                  value={humanColor === 'white' ? blackModel : whiteModel}
                  onChange={e => humanColor === 'white'
                    ? setBlackModel(e.target.value)
                    : setWhiteModel(e.target.value)
                  }
                >
                  {models.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <span className="hint">
                  {models.length === 0 ? '⚠ Make sure Ollama is running' : `${models.length} models available`}
                </span>
              </div>
            </>
          )}

          {/* Bot vs Bot options */}
          {mode === 'bot_vs_bot' && (
            <>
              <div className="two-col">
                <div className="field-group">
                  <label>♔ White Model</label>
                  <select value={whiteModel} onChange={e => setWhiteModel(e.target.value)}>
                    {models.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label>♚ Black Model</label>
                  <select value={blackModel} onChange={e => setBlackModel(e.target.value)}>
                    {models.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label>Move Delay: {delayMs / 1000}s</label>
                <input
                  type="range"
                  min={500}
                  max={10000}
                  step={500}
                  value={delayMs}
                  onChange={e => setDelayMs(Number(e.target.value))}
                />
                <div className="range-labels">
                  <span>0.5s</span>
                  <span>10s</span>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleCreate} disabled={loading || models.length === 0}>
            {loading ? '⟳ Creating...' : '♛ Start Game'}
          </button>
        </div>
      </div>
    </div>
  )
}

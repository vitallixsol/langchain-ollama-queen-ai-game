import { useGameStore } from '../store/gameStore'
import type { Game } from '../types'

interface Props {
  game: Game
  onStartBotVsBot: () => void
  onStopBotVsBot: () => void
}

export default function GameInfo({ game, onStartBotVsBot, onStopBotVsBot }: Props) {
  const { isThinking } = useGameStore()

  const statusLabel = () => {
    if (game.status === 'finished') {
      return game.result === '1-0' ? '♔ White wins!' : '♚ Black wins!'
    }
    if (game.status === 'draw') return '½ Draw'
    if (isThinking) return '🤔 Bot is thinking...'
    return game.is_running ? '▶ Bot vs Bot running' : '● Active'
  }

  const statusClass = () => {
    if (game.status === 'finished') return 'status-finished'
    if (game.status === 'draw') return 'status-draw'
    if (game.is_running) return 'status-running'
    return 'status-active'
  }

  return (
    <div className="game-info">
      <div className="players-display">
        <div className="player white-player">
          <div className="player-piece">♔</div>
          <div className="player-info">
            <div className="player-color">White</div>
            <div className="player-name">{game.white_player}</div>
          </div>
        </div>

        <div className="vs-divider">VS</div>

        <div className="player black-player">
          <div className="player-piece">♚</div>
          <div className="player-info">
            <div className="player-color">Black</div>
            <div className="player-name">{game.black_player}</div>
          </div>
        </div>
      </div>

      <div className={`status-badge ${statusClass()}`}>
        {statusLabel()}
      </div>

      {game.mode === 'bot_vs_bot' && game.status === 'active' && (
        <div className="bot-controls">
          {!game.is_running ? (
            <button className="btn-run" onClick={onStartBotVsBot}>
              ▶ Start Auto-Play
            </button>
          ) : (
            <button className="btn-stop" onClick={onStopBotVsBot}>
              ⏹ Pause
            </button>
          )}
        </div>
      )}
    </div>
  )
}

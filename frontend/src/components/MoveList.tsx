import { useEffect, useRef } from 'react'
import type { MoveRecord } from '../types'

interface Props {
  moves: MoveRecord[]
  lastReasoning?: string
}

export default function MoveList({ moves, lastReasoning }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [moves.length])

  // Pair moves into rows
  const pairs: Array<{ white?: MoveRecord; black?: MoveRecord; num: number }> = []
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({
      num: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    })
  }

  return (
    <div className="move-list">
      <div className="move-list-header">Move History</div>

      <div className="move-list-body">
        {pairs.length === 0 && (
          <div className="no-moves">No moves yet</div>
        )}
        {pairs.map(({ num, white, black }) => (
          <div key={num} className="move-row">
            <span className="move-num">{num}.</span>
            <span className={`move-san white ${!white ? 'empty' : ''}`}>
              {white?.san ?? ''}
            </span>
            <span className={`move-san black ${!black ? 'empty' : ''}`}>
              {black?.san ?? ''}
            </span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {lastReasoning && (
        <div className="reasoning-box">
          <div className="reasoning-label">🤖 Bot Reasoning</div>
          <div className="reasoning-text">{lastReasoning}</div>
        </div>
      )}
    </div>
  )
}

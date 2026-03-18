import { useState, useCallback } from 'react'
import { Chessboard } from 'react-chessboard'
import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import { useGameStore } from '../store/gameStore'

export default function ChessBoardComponent() {
  const { currentGame, makeHumanMove, isThinking } = useGameStore()
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null)
  const [optionSquares, setOptionSquares] = useState<Record<string, object>>({})

  if (!currentGame) return null

  const fen = currentGame.fen
  const chess = new Chess(fen)
  const isHumanTurn = (() => {
    if (currentGame.mode === 'bot_vs_bot') return false
    if (currentGame.status !== 'active') return false
    const turn = chess.turn() === 'w' ? 'white' : 'black'
    return turn === currentGame.human_color
  })()

  const getMoveOptions = (square: Square) => {
    const moves = chess.moves({ square, verbose: true })
    if (moves.length === 0) return false
    const newSquares: Record<string, object> = {}
    moves.forEach(m => {
      newSquares[m.to] = {
        background:
          chess.get(m.to) && chess.get(m.to)?.color !== chess.get(square)?.color
            ? 'radial-gradient(circle, rgba(220,50,50,0.6) 85%, transparent 85%)'
            : 'radial-gradient(circle, rgba(100,200,100,0.5) 25%, transparent 25%)',
        borderRadius: '50%',
      }
    })
    newSquares[square] = { background: 'rgba(255, 215, 0, 0.4)' }
    setOptionSquares(newSquares)
    return true
  }

  const onSquareClick = useCallback((square: Square) => {
    if (!isHumanTurn || isThinking) return

    if (selectedSquare) {
      // Try to make move
      const moves = chess.moves({ square: selectedSquare, verbose: true })
      const move = moves.find(m => m.to === square)
      if (move) {
        const uci = `${move.from}${move.to}${move.promotion ?? ''}`
        makeHumanMove(uci)
        setSelectedSquare(null)
        setOptionSquares({})
        return
      }
    }

    // Select square
    const piece = chess.get(square)
    if (piece && piece.color === (chess.turn())) {
      setSelectedSquare(square)
      getMoveOptions(square)
    } else {
      setSelectedSquare(null)
      setOptionSquares({})
    }
  }, [isHumanTurn, isThinking, selectedSquare, chess, makeHumanMove])

  const onPieceDrop = useCallback((sourceSquare: Square, targetSquare: Square, piece: string): boolean => {
    if (!isHumanTurn || isThinking) return false
    const promotion = piece[1]?.toLowerCase() === 'p' &&
      (targetSquare[1] === '8' || targetSquare[1] === '1') ? 'q' : undefined
    const uci = `${sourceSquare}${targetSquare}${promotion ?? ''}`

    // Validate
    const move = chess.moves({ square: sourceSquare, verbose: true }).find(m => m.to === targetSquare)
    if (!move) return false

    makeHumanMove(uci)
    setSelectedSquare(null)
    setOptionSquares({})
    return true
  }, [isHumanTurn, isThinking, chess, makeHumanMove])

  const boardOrientation = currentGame.mode === 'human_vs_bot'
    ? (currentGame.human_color ?? 'white')
    : 'white'

  const customSquareStyles = {
    ...optionSquares,
    ...(selectedSquare ? { [selectedSquare]: { background: 'rgba(255, 215, 0, 0.5)' } } : {}),
  }

  return (
    <div className="board-wrapper">
      {isThinking && (
        <div className="thinking-overlay">
          <div className="thinking-spinner" />
          <span>Bot is thinking…</span>
        </div>
      )}
      <Chessboard
        position={fen}
        onSquareClick={onSquareClick}
        onPieceDrop={onPieceDrop}
        boardOrientation={boardOrientation as 'white' | 'black'}
        customSquareStyles={customSquareStyles}
        arePiecesDraggable={isHumanTurn && !isThinking}
        customBoardStyle={{
          borderRadius: '8px',
          boxShadow: '0 8px 40px rgba(0,0,0,0.5)',
        }}
        customDarkSquareStyle={{ backgroundColor: '#4a7c59' }}
        customLightSquareStyle={{ backgroundColor: '#f0d9b5' }}
        animationDuration={200}
      />
    </div>
  )
}

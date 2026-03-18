export type GameMode = 'human_vs_bot' | 'bot_vs_bot'
export type GameStatus = 'active' | 'finished' | 'draw'
export type PlayerColor = 'white' | 'black'

export interface MoveRecord {
  id: number
  game_id: string
  move_number: number
  color: PlayerColor
  uci: string
  san: string
  fen_after: string
  reasoning: string
  timestamp: string
}

export interface Game {
  id: string
  mode: GameMode
  white_player: string
  black_player: string
  fen: string
  pgn: string
  status: GameStatus
  result: string
  human_color: PlayerColor | null
  created_at: string
  updated_at: string
  moves?: MoveRecord[]
  is_running?: boolean
  delay_ms?: number
}

export interface CreateGameOptions {
  mode: GameMode
  white_model?: string
  black_model?: string
  human_color?: PlayerColor
  delay_ms?: number
}

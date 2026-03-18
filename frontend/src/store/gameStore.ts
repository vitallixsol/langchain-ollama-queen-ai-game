import { create } from 'zustand'
import type { Game, MoveRecord, PlayerColor } from '../types'
import * as api from '../utils/api'

interface GameStore {
  // State
  models: string[]
  currentGame: Game | null
  moves: MoveRecord[]
  selectedSquare: string | null
  isThinking: boolean
  lastReasoning: string
  pollInterval: ReturnType<typeof setInterval> | null
  error: string | null

  // Actions
  loadModels: () => Promise<void>
  createGame: (opts: Parameters<typeof api.createGame>[0]) => Promise<void>
  loadGame: (id: string) => Promise<void>
  makeHumanMove: (uci: string) => Promise<void>
  triggerBotMove: () => Promise<void>
  startBotVsBot: (delayMs: number) => Promise<void>
  stopBotVsBot: () => Promise<void>
  startPolling: () => void
  stopPolling: () => void
  setError: (msg: string | null) => void
  reset: () => void
}

export const useGameStore = create<GameStore>((set, get) => ({
  models: [],
  currentGame: null,
  moves: [],
  selectedSquare: null,
  isThinking: false,
  lastReasoning: '',
  pollInterval: null,
  error: null,

  loadModels: async () => {
    try {
      const models = await api.getModels()
      set({ models })
    } catch {
      set({ models: ['llama3', 'mistral', 'phi3', 'gemma2'] })
    }
  },

  createGame: async (opts) => {
    set({ error: null })
    try {
      const res = await api.createGame(opts)
      const game = await api.getGame(res.game_id)
      set({ currentGame: game, moves: [], lastReasoning: '', isThinking: false })
    } catch (e: any) {
      set({ error: e.message })
    }
  },

  loadGame: async (id) => {
    try {
      const game = await api.getGame(id)
      set({ currentGame: game, moves: game.moves ?? [] })
    } catch (e: any) {
      set({ error: e.message })
    }
  },

  makeHumanMove: async (uci) => {
    const { currentGame } = get()
    if (!currentGame) return
    set({ error: null })
    try {
      const res = await api.sendHumanMove(currentGame.id, uci)
      const game = await api.getGame(currentGame.id)
      set({ currentGame: game, moves: game.moves ?? [] })

      // If game still active and it's the bot's turn, trigger bot
      if (res.status === 'active') {
        await get().triggerBotMove()
      }
    } catch (e: any) {
      set({ error: e.message })
    }
  },

  triggerBotMove: async () => {
    const { currentGame } = get()
    if (!currentGame || currentGame.status !== 'active') return
    set({ isThinking: true, error: null })
    try {
      const res = await api.triggerBotMove(currentGame.id)
      set({ lastReasoning: res.reasoning || '' })
      const game = await api.getGame(currentGame.id)
      set({ currentGame: game, moves: game.moves ?? [], isThinking: false })
    } catch (e: any) {
      set({ error: e.message, isThinking: false })
    }
  },

  startBotVsBot: async (delayMs) => {
    const { currentGame } = get()
    if (!currentGame) return
    await api.startBotVsBot(currentGame.id, delayMs)
    const game = await api.getGame(currentGame.id)
    set({ currentGame: game })
    get().startPolling()
  },

  stopBotVsBot: async () => {
    const { currentGame } = get()
    if (!currentGame) return
    await api.stopBotVsBot(currentGame.id)
    get().stopPolling()
    const game = await api.getGame(currentGame.id)
    set({ currentGame: game })
  },

  startPolling: () => {
    const { pollInterval, currentGame } = get()
    if (pollInterval || !currentGame) return

    const interval = setInterval(async () => {
      const { currentGame: g } = get()
      if (!g) return
      const game = await api.getGame(g.id)
      set({ currentGame: game, moves: game.moves ?? [] })

      if (game.status !== 'active' || !game.is_running) {
        get().stopPolling()
      }
    }, 1500)

    set({ pollInterval: interval })
  },

  stopPolling: () => {
    const { pollInterval } = get()
    if (pollInterval) clearInterval(pollInterval)
    set({ pollInterval: null })
  },

  setError: (msg) => set({ error: msg }),

  reset: () => {
    get().stopPolling()
    set({
      currentGame: null,
      moves: [],
      lastReasoning: '',
      isThinking: false,
      error: null,
    })
  },
}))

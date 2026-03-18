import axios from 'axios'
import type { Game, CreateGameOptions, MoveRecord } from '../types'

const api = axios.create({
  baseURL: 'http://localhost:5000/api'
})

export const getModels = async (): Promise<string[]> => {
  const { data } = await api.get('/models')
  return data.models
}

export const getGames = async (): Promise<Game[]> => {
  const { data } = await api.get('/games')
  return data.games
}

export const createGame = async (opts: CreateGameOptions): Promise<{ game_id: string; fen: string; mode: string }> => {
  const { data } = await api.post('/games', opts)
  return data
}

export const getGame = async (gameId: string): Promise<Game> => {
  const { data } = await api.get(`/games/${gameId}`)
  return data
}

export const sendHumanMove = async (gameId: string, move: string) => {
  const { data } = await api.post(`/games/${gameId}/move`, { move })
  return data
}

export const triggerBotMove = async (gameId: string) => {
  const { data } = await api.post(`/games/${gameId}/bot-move`)
  return data
}

export const startBotVsBot = async (gameId: string, delayMs = 2000) => {
  const { data } = await api.post(`/games/${gameId}/start-bot-vs-bot`, { delay_ms: delayMs })
  return data
}

export const stopBotVsBot = async (gameId: string) => {
  const { data } = await api.post(`/games/${gameId}/stop-bot-vs-bot`)
  return data
}

export const getMoves = async (gameId: string): Promise<MoveRecord[]> => {
  const { data } = await api.get(`/games/${gameId}/moves`)
  return data.moves
}

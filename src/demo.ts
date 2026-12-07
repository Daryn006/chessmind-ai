import { Chess } from 'chess.js'
import type { Game } from './api'

export const demoPgn = '[White "Student"]\n[Black "Friend"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1'
const board = new Chess()
const start = board.fen()
board.loadPgn(demoPgn)
export const demoGame: Game = {
  game_id: 'local-demo',
  headers: board.getHeaders(),
  start_fen: start,
  moves: board.history({ verbose: true }).map((move, index) => ({
    ply: index + 1, move_number: Math.floor(index / 2) + 1,
    color: move.color === 'w' ? 'white' : 'black',
    san: move.san, uci: move.from + move.to, fen_before: move.before, fen_after: move.after
  }))
}
export const demoNotes = [
  '',
  'Пешка ушла с f2 и открыла диагональ к белому королю на e1.',
  'Чёрные заняли центр пешкой и открыли ферзю путь с d8 на h4.',
  'После g4 белые уже не могут перекрыть диагональ ходом g3. Чёрные играют ферзём на h4 и ставят мат.',
  'Ферзь с h4 даёт шах по диагонали h4–g3–f2–e1. У короля нет свободного поля, а белые не могут взять ферзя или закрыться.'
]

import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { coachAction } from '../src/coachCommands.ts'
import { demoGame } from '../src/demo.ts'

const ask = (question, ply = 0, review = null) => coachAction(question, demoGame, ply, review)
assert.deepEqual(ask('ход два чёрных'), { kind: 'navigate', ply: 4 })
assert.equal(ask('назад').kind, 'answer')
assert.deepEqual(ask('следующая ошибка', 1, { critical_moments: [3, 1] }), { kind: 'navigate', ply: 3 })
assert.deepEqual(ask('Лучший ход?'), { kind: 'best' })
assert.equal(ask('Кто защищает e2?').text.includes('d1'), true)
assert.equal(ask('Кто защищает e4?', 1).text.includes('После выбранного хода'), true)
assert.match(ask('Где я потерял ферзя?').text, /нет/)
const simple = new Chess('4k3/8/8/8/8/8/q7/R3K3 w - - 0 18')
const move = simple.move('Rxa2')
const capture = { ...demoGame, moves: [{ ply: 1, san: move.san, uci: move.lan, fen_before: move.before }] }
assert.deepEqual(coachAction('Где взяли чёрного ферзя?', capture, 1, null), { kind: 'navigate', ply: 1 })
for (const phrase of ['что если Nf3?', 'а что было бы, если я сыграл конем на эф три?', 'что если g1f3?']) {
  const action = ask(phrase, 1)
  assert.equal(action.kind, 'variation', phrase)
  assert.equal(action.san, 'Nf3')
}
const alternative = ask('что если d5?', 2)
const board = new Chess()
board.loadPgn(alternative.pgn)
assert.deepEqual(board.history(), ['d5'])
assert.equal(board.history({verbose: true})[0].before, demoGame.moves[1].fen_before)
assert.match(ask('Что если Qh4?', 1).text, /легальный ход/)
assert.deepEqual(demoGame.moves.map(m => m.san), ['f3','e5','g4','Qh4#'])
console.log('PASS: review navigation, square facts, queen capture and legal alternate PGN')

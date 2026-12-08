import { useState, type FormEvent } from 'react'
import { Chess, type Square } from 'chess.js'
import type { GameMove } from './api'

type Claim = 'attacked' | 'defended' | 'empty'
const squares: Square[] = []
for (const file of 'abcdefgh') {
  for (const rank of '12345678') squares.push((file + rank) as Square)
}

export function PositionCheck({ move }: { move: GameMove }) {
  const [square, setSquare] = useState(move.uci.slice(2, 4) as Square)
  const [claim, setClaim] = useState<Claim>('attacked')
  const [result, setResult] = useState('')
  function check(event: FormEvent) {
    event.preventDefault()
    const board = new Chess(move.fen_before)
    const player = board.turn()
    const enemy = player === 'w' ? 'b' : 'w'
    const piece = board.get(square)
    if (claim === 'empty') {
      setResult(piece ? `Нет. Поле ${square} занято.` : `Да. Поле ${square} свободно.`)
      return
    }
    const attackers = board.attackers(square, claim === 'attacked' ? enemy : player)
    setResult(attackers.length
      ? `Да. Поле ${square} атаковано с ${attackers.join(', ')}.`
      : `Нет. Ни одна фигура выбранной стороны не атакует ${square}.`)
  }

  return <details className="position-check history-card">
    <summary>Проверить свою оценку позиции</summary>
    <p>Вспомните, что вы предполагали перед ходом {move.san}. Проверьте одно утверждение на доске до хода.</p>
    <form onSubmit={check}>
      <label>Поле <select value={square} onChange={event => { setSquare(event.target.value as Square); setResult('') }}>
        {squares.map(s => <option key={s}>{s}</option>)}
      </select></label>
      <label>Моё утверждение <select value={claim} onChange={event => { setClaim(event.target.value as Claim); setResult('') }}>
        <option value="attacked">Соперник атакует это поле</option>
        <option value="defended">Мои фигуры атакуют это поле</option>
        <option value="empty">Поле свободно</option>
      </select></label>
      <button className="secondary">Проверить</button>
    </form>
    <p role="status">{result}</p>
  </details>
}

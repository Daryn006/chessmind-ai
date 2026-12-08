import { useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { ArrowDownUp, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatEvaluation, type Explanation, type Game, type GameMove } from './api'
import './review-board.css'

const glyphs: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const names: Record<string, string> = { k: 'король', q: 'ферзь', r: 'ладья', b: 'слон', n: 'конь', p: 'пешка' }

interface Props {
  game: Game | null
  move?: GameMove
  ply: number
  explanation: Explanation | null
  disabled: boolean
  flipped: boolean
  onFlip: () => void
  onSelect: (ply: number) => void
}

export function ReviewBoard({ game, move, ply, explanation, disabled, flipped, onFlip, onSelect }: Props) {
  const [before, setBefore] = useState(false)
  const [preview, setPreview] = useState<{ fen: string; label: string; uci: string } | null>(null)
  const [position, setPosition] = useState(move)
  if (position !== move) {
    setPosition(move)
    setBefore(false)
    setPreview(null)
  }
  const board = new Chess(preview?.fen ?? (before ? move?.fen_before : move?.fen_after) ?? game?.start_fen)
  const files = flipped ? 'hgfedcba' : 'abcdefgh'
  const ranks = flipped ? '12345678' : '87654321'
  const uci = preview?.uci ?? (before ? '' : move?.uci)
  const moveLabel = move && `${move.move_number}${move.color === 'white' ? '.' : '…'} ${move.san}`
  const label = preview?.label ?? (move ? `${before ? 'До' : 'После'} хода ${moveLabel}` : 'Начальная позиция')

  function side(value: boolean) {
    setBefore(value)
    setPreview(null)
  }

  return <section className="board-panel" aria-label="Просмотр позиции">
    <div className="player"><b aria-hidden="true">♚</b><div>
      {game ? `${game.headers.White || 'Белые'} — ${game.headers.Black || 'Чёрные'}` : 'Ваша партия'}
      <small role="status">{label}</small>
    </div></div>
    {move && <div className="board-switch" aria-label="Позиция хода">
      <button aria-pressed={before && !preview} onClick={() => side(true)}>До хода</button>
      <button aria-pressed={!before && !preview} onClick={() => side(false)}>После хода</button>
    </div>}
    <div className="board" role="group" aria-label={label} tabIndex={game ? 0 : -1}
      onKeyDown={e => {
        if (!game || disabled || e.altKey || e.metaKey || e.ctrlKey) return
        const target: Record<string, number> = { ArrowLeft: ply - 1, ArrowRight: ply + 1, Home: 0, End: game.moves.length }
        if (e.key in target) { e.preventDefault(); onSelect(target[e.key]) }
      }}>
      {[...ranks].flatMap((rank, ri) => [...files].map((file, fi) => {
        const square = (file + rank) as Square
        const piece = board.get(square)
        const light = (file.charCodeAt(0) - 97 + Number(rank)) % 2 === 0
        const last = uci?.slice(0, 2) === square || uci?.slice(2, 4) === square
        const occupant = piece ? (piece.color === 'w' ? 'белые, ' : 'чёрные, ') + names[piece.type] : 'пусто'
        return <div key={square} className={`square ${light ? 'light' : 'dark'} ${last ? 'last' : ''}`} role="img" aria-label={square + ', ' + occupant}>
          {fi === 0 && <span className="rank">{rank}</span>}{ri === 7 && <span className="file">{file}</span>}
          {piece && <span className={`piece ${piece.color === 'w' ? 'white' : 'black'}`}>{glyphs[piece.type]}</span>}
        </div>
      }))}
    </div>
    <div className="tools">
      <button disabled={disabled || !game || ply === 0} onClick={() => onSelect(ply - 1)}><ChevronLeft size={17}/>Назад</button>
      <button onClick={onFlip}><ArrowDownUp size={16}/>Перевернуть</button>
      <button disabled={disabled || !game || ply === game.moves.length} onClick={() => onSelect(ply + 1)}>Вперёд<ChevronRight size={17}/></button>
    </div>
    {game && <p className="hint">На доске используйте ← и → для перехода между ходами.</p>}
    {explanation && move && <div className="line-preview">
      {explanation.facts.best_lines.map((line, index) => {
        const variation = new Chess(move.fen_before)
        const steps = []
        for (const san of line.moves_san) {
          try {
            const played = variation.move(san)
            steps.push({ fen: variation.fen(), label: `Вариант ${index + 1} · ${played.san}`, uci: played.from + played.to, san: played.san })
          } catch { break }
        }
        if (!steps.length) return null
        return <div key={index}><strong>Вариант {index + 1} · {formatEvaluation(line.eval)}</strong>
          <div>{steps.map((step, n) => <button className="secondary" key={n} onClick={() => setPreview(step)} aria-pressed={preview?.fen === step.fen}>{step.san}</button>)}</div>
        </div>
      })}
    </div>}
  </section>
}

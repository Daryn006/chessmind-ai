import { useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { ArrowDownUp, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatEvaluation, type Explanation, type Game, type GameMove } from './api'
import './review-board.css'

const glyphs: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const names: Record<string, string> = { k: 'король', q: 'ферзь', r: 'ладья', b: 'слон', n: 'конь', p: 'пешка' }

export type ReviewVariation = { fen: string; moves: string[]; label: string }
type Preview = { line: string; index: number; fen: string; uci: string; san: string }

function replay(line: ReviewVariation): Preview[] {
  const board = new Chess(line.fen)
  const steps: Preview[] = []
  for (const san of line.moves) {
    try {
      const move = board.move(san)
      steps.push({ line: line.label, index: steps.length, fen: board.fen(), uci: move.from + move.to, san: move.san })
    } catch { break }
  }
  return steps
}

interface Props {
  hypothetical: ReviewVariation | null
  game: Game | null
  move?: GameMove
  ply: number
  explanation: Explanation | null
  disabled: boolean
  flipped: boolean
  onFlip: () => void
  onSelect: (ply: number) => void
}

export function ReviewBoard({ game, move, ply, explanation, hypothetical, disabled, flipped, onFlip, onSelect }: Props) {
  const [before, setBefore] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [context, setContext] = useState({ move, explanation, hypothetical })
  if (context.move !== move || context.explanation !== explanation || context.hypothetical !== hypothetical) {
    setContext({ move, explanation, hypothetical })
    if (context.move !== move) setBefore(false)
    setPreview(hypothetical && context.hypothetical !== hypothetical ? replay(hypothetical)[0] ?? null : null)
  }
  const facts = explanation?.facts
  const lines: ReviewVariation[] = []
  if (facts && move) {
    facts.best_lines.forEach((line, index) => lines.push({
      fen: move.fen_before, moves: line.moves_san, label: `Вариант ${index + 1} · ${formatEvaluation(line.eval)}`
    }))
    if (facts.reply_line) lines.push({
      fen: move.fen_after, moves: facts.reply_line.moves_san, label: 'Ответ на сыгранный ход'
    })
  }
  if (hypothetical) lines.push(hypothetical)
  const board = new Chess(preview?.fen ?? (before ? move?.fen_before : move?.fen_after) ?? game?.start_fen)
  const files = flipped ? 'hgfedcba' : 'abcdefgh'
  const ranks = flipped ? '12345678' : '87654321'
  const uci = preview?.uci ?? (before ? '' : move?.uci)
  const moveLabel = move && `${move.move_number}${move.color === 'white' ? '.' : '…'} ${move.san}`
  const label = preview ? `${preview.line} · ${preview.san}` : (move ? `${before ? 'До' : 'После'} хода ${moveLabel}` : 'Начальная позиция')

  function side(value: boolean) {
    setBefore(value)
    setPreview(null)
  }

  return <section id="review-board" className="board-panel" aria-label="Просмотр позиции">
    <div className="player"><b aria-hidden="true">♚</b><div>
      {game ? `${game.headers.White || 'Белые'} — ${game.headers.Black || 'Чёрные'}` : 'Ваша партия'}
      <small role="status">{label}</small>
    </div></div>
    {(move || preview) && <div className="board-switch" aria-label="Позиция хода">
      {move && <button aria-pressed={before && !preview} onClick={() => side(true)}>До хода</button>}
      <button aria-pressed={!before && !preview} onClick={() => side(false)}>{move ? 'После хода' : 'Начальная позиция'}</button>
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
    {!!lines.length && <div className="line-preview">
      {lines.map(line => {
        const steps = replay(line)
        if (!steps.length) return null
        return <div key={line.label}><strong>{line.label}</strong>
          <div>{steps.map(step => <button type="button" className="secondary" key={step.index}
            onClick={() => setPreview(step)} aria-pressed={preview?.line === step.line && preview.index === step.index}>
            {step.san}
          </button>)}</div>
        </div>
      })}
    </div>}
  </section>
}

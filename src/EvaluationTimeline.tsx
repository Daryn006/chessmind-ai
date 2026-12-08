import { useEffect, useRef } from 'react'
import { formatEvaluation } from './api'
import type { Game, Review } from './api'
import './evaluation-timeline.css'

export function EvaluationTimeline({ game, review, ply, disabled, onSelect }: {
  game: Game
  review: Review
  ply: number
  disabled: boolean
  onSelect: (ply: number) => void
}) {
  const moves = new Map(game.moves.map(move => [move.ply, move]))
  const first = review.moves[0]
  const points = first ? [
    { ply: 0, label: 'Начало партии', value: first.eval_before },
    ...review.moves.map(entry => {
      const move = moves.get(entry.ply)
      const label = move ? `${move.move_number}${move.color === 'white' ? '.' : '…'} ${move.san}` : entry.san
      return { ply: entry.ply, label, value: entry.eval_after }
    })
  ] : []
  const critical = new Set(review.critical_moments)
  const active = useRef<HTMLButtonElement>(null)
  const track = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!active.current || !track.current) return
    const item = active.current.getBoundingClientRect()
    const view = track.current.getBoundingClientRect()
    if (item.left < view.left || item.right > view.right) {
      track.current.scrollLeft += item.left - view.left - (view.width - item.width) / 2
    }
  }, [ply, review])

  if (!points.length) return null

  return <section className="evaluation-timeline" aria-labelledby="evaluation-title">
    <h3 id="evaluation-title">Оценка партии</h3>
    <p>Stockfish. Плюс — перевес белых, минус — чёрных. Точка отмечает критический ход.</p>
    <div ref={track} className="evaluation-track" role="group" aria-label="Оценки по ходам">
      {points.map(point => {
        const cp = point.value.cp
        const height = Math.min(100, Math.abs(cp) / 8)
        const score = formatEvaluation(point.value)
        const label = `${point.label}, ${score}${critical.has(point.ply) ? ', критический ход' : ''}`
        return <button key={point.ply} type="button" className="evaluation-step" disabled={disabled}
          aria-pressed={ply === point.ply} aria-label={label} title={label}
          ref={ply === point.ply ? active : null} onClick={() => onSelect(point.ply)}>
          <span className="evaluation-bars" aria-hidden="true">
            <span className="evaluation-positive">{cp > 0 && <span style={{ height: height + '%' }}/>}</span>
            <span className="evaluation-negative">{cp < 0 && <span style={{ height: height + '%' }}/>}</span>
          </span>
          <span className="evaluation-label">{point.ply === 0 ? '0' : point.label.split(' ')[0]}</span>
          {critical.has(point.ply) && <span className="evaluation-critical" aria-hidden="true">●</span>}
        </button>
      })}
    </div>
    <p className="evaluation-selected" aria-live="polite">
      {points.filter(point => point.ply === ply).map(point => <span key={point.ply}>{point.label} · {formatEvaluation(point.value)}</span>)}
    </p>
  </section>
}

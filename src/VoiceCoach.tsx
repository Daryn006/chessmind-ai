import type { ReviewVariation } from './ReviewBoard'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Mic, MicOff } from 'lucide-react'
import { api, formatEvaluation, type Explanation, type Game, type Review } from './api'
import { coachAction } from './coachCommands'
import { demoGame, demoNotes } from './demo'
import { Narration } from './Narration'
import './voice-coach.css'

interface Recognition {
  lang: string
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  abort(): void
}

type Props = {
  game: Game
  ply: number
  review: Review | null
  explanation: Explanation | null
  onSelect: (ply: number) => void
  onVariation: (variation: ReviewVariation) => void
  disabled: boolean
}

export function VoiceCoach({ game, ply, review, explanation, onSelect, onVariation, disabled }: Props) {
  const [input, setInput] = useState('')
  const [answer, setAnswer] = useState('')
  const [variation, setVariation] = useState<ReviewVariation | null>(null)
  const [pending, setPending] = useState(false)
  const [listening, setListening] = useState(false)
  const [micError, setMicError] = useState('')
  const generation = useRef(0)
  const recording = useRef<Recognition | null>(null)
  const browser = window as Window & {
    SpeechRecognition?: new () => Recognition
    webkitSpeechRecognition?: new () => Recognition
  }
  const SpeechInput = browser.SpeechRecognition ?? browser.webkitSpeechRecognition
  useEffect(() => () => {
    generation.current++
    const mic = recording.current
    if (mic) {
      mic.onend = mic.onerror = mic.onresult = null
      mic.abort()
    }
  }, [])

  function dictate() {
    if (recording.current) { recording.current.abort(); return }
    if (!SpeechInput) return
    setMicError('')
    const mic = new SpeechInput()
    mic.lang = 'ru-RU'
    mic.onresult = event => { const text = event.results[0]?.[0]?.transcript; if (text) setInput(text) }
    mic.onend = () => { recording.current = null; setListening(false) }
    mic.onerror = e => {
      if (e.error === 'aborted') return
      setMicError(e.error === 'not-allowed' ? 'Браузер не разрешил доступ к микрофону. Введите команду с клавиатуры.' : 'Не удалось распознать речь. Повторите запись или введите команду.')
    }
    recording.current = mic
    try { mic.start(); setListening(true) }
    catch { recording.current = null; setMicError('Не удалось включить микрофон. Введите команду с клавиатуры.') }
  }

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!input.trim() || disabled || pending || listening) return
    const request = ++generation.current
    setAnswer('')
    setVariation(null)
    setPending(true)
    try {
      const action = coachAction(input, game, ply, review)
      if (action.kind === 'navigate') { onSelect(action.ply); return }
      if (action.kind === 'answer') { setAnswer(action.text); return }
      if (action.kind === 'variation') {
        const alternative = { fen: action.fen, moves: [action.san], label: 'Альтернативный ход' }
        if (game === demoGame) {
          setVariation(alternative)
          setAnswer('Ход ' + action.san + ' легален. Чтобы получить оценку Stockfish, загрузите PGN на сервер и задайте вопрос ещё раз.')
          return
        }
        const scenario = await api.upload(action.pgn)
        if (request !== generation.current) return
        const result = await api.explain(scenario.game_id, 1)
        if (request !== generation.current) return
        const reply = result.facts.reply_line?.moves_san ?? []
        setVariation({ ...alternative, moves: [action.san, ...reply] })
        const line = reply.join(' → ')
        setAnswer('Вариант ' + action.san + '. Оценка для белых: ' + formatEvaluation(result.facts.eval_after) + '. ' + result.explanation + (line ? ' Продолжение: ' + line + '.' : ''))
        return
      }
      if (!ply) { setAnswer('Выберите сыгранный ход для объяснения.'); return }
      if (game === demoGame) {
        setAnswer(action.kind === 'explain' ? demoNotes[ply] : 'Демо содержит готовые пояснения. Лучший ход определяет Stockfish после загрузки PGN на сервер.')
        return
      }
      const best = review?.moves.find(move => move.ply === ply)?.best_move_san
      if (action.kind === 'best' && best) { setAnswer('Лучший ход по анализу Stockfish: ' + best + '.'); return }
      const data = explanation ?? await api.explain(game.game_id, ply)
      if (request !== generation.current) return
      if (action.kind === 'explain') setAnswer(data.explanation)
      else {
        const line = data.facts.best_lines[0]?.moves_san.join(' → ')
        setAnswer(line ? 'Лучший вариант по анализу Stockfish: ' + line + '.' : 'Движок не вернул вариант для этой позиции.')
      }
    } catch (error) {
      if (request === generation.current) setAnswer(error instanceof Error ? error.message : 'Не удалось получить ответ.')
    } finally {
      if (request === generation.current) setPending(false)
    }
  }

  return <section className="history-card voice-coach">
    <h3>Спросить о ходе</h3>
    <form onSubmit={ask}>
      <label htmlFor="coach-question">Команда или вопрос</label>
      <input id="coach-question" value={input} onChange={event => setInput(event.target.value)} maxLength={300} placeholder="Что если конь на f3?" autoComplete="off"/>
      <div className="pgn-actions">
        {SpeechInput && <button type="button" className="secondary" onClick={dictate} disabled={disabled || pending} aria-pressed={listening}>{listening ? <MicOff size={16}/> : <Mic size={16}/>} {listening ? 'Отменить запись' : 'Диктовать'}</button>}
        <button className="analyze" type="submit" disabled={disabled || pending || listening || !input.trim()}>{pending ? 'Проверяем…' : 'Выполнить'}</button>
      </div>
      {listening && <p role="status">Слушаю… После распознавания проверьте текст и нажмите «Выполнить».</p>}
      {micError && <p role="status">{micError}</p>}
    </form>
    <details><summary>Какие команды доступны?</summary>
      <p>«Назад», «вперёд», «ход 2 чёрных», «где я потерял ферзя?», «следующая ошибка», «объясни ход», «лучший ход». Чтобы проверить позицию после выбранного хода, спросите «кто защищает e4?» или «кто атакует e4?».</p>
      <p>«Что если Nf3?» проверяет альтернативу из позиции перед выбранным ходом. Можно ввести координаты, например g1f3.</p>
    </details>
    {answer && <div className="result"><p aria-live="polite">{answer}</p>{variation && <button type="button" className="secondary" onClick={() => onVariation(variation)}>Показать вариант на доске</button>}
      <Narration key={answer} text={answer}/></div>}
  </section>
}

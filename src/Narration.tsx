import { useEffect, useRef, useState } from 'react'
import { Volume2, Square } from 'lucide-react'

export function Narration({ text }: { text: string }) {
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
  const active = useRef<SpeechSynthesisUtterance | null>(null)
  function stop() {
    if (!active.current) return
    active.current = null
    window.speechSynthesis.cancel()
  }
  useEffect(() => () => stop(), [])
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window))
    return <p className="hint">Озвучивание недоступно в этом браузере.</p>
  function toggle() {
    setError('')
    if (active.current) { stop(); setPlaying(false); return }
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = /[а-яё]/i.test(text) ? 'ru-RU' : 'en-US'
    const finish = (event: Event) => {
      if (active.current !== utterance) return
      active.current = null
      setPlaying(false)
      if (event.type === 'error') setError('Не удалось воспроизвести речь. Проверьте доступные голоса браузера.')
    }
    utterance.onend = finish
    utterance.onerror = finish
    active.current = utterance
    setPlaying(true)
    window.speechSynthesis.speak(utterance)
  }
  return <><button type="button" className="secondary" onClick={toggle}>{playing ? <Square size={16}/> : <Volume2 size={16}/>} {playing ? 'Остановить' : 'Озвучить объяснение'}</button>{error && <p role="status">{error}</p>}</>
}


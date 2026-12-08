import { useEffect, useRef, useState } from 'react'
import { Square, Volume2 } from 'lucide-react'

type Playback = {
  utterance: SpeechSynthesisUtterance
  finish: (failed?: boolean) => void
}

let current: Playback | null = null

function stopCurrent() {
  if (!current) return
  const playback = current
  // Release ownership before cancel(), which can dispatch an error synchronously.
  playback.finish()
  window.speechSynthesis.cancel()
}

export function Narration({ text }: { text: string }) {
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
  const own = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    setError('')
    return () => {
      if (own.current && current?.utterance === own.current) stopCurrent()
    }
  }, [text])

  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    return <p className="hint">Озвучивание недоступно в этом браузере.</p>
  }

  function toggle() {
    const wasPlaying = !!own.current && current?.utterance === own.current
    stopCurrent()
    if (wasPlaying) return

    setError('')
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = /[а-яё]/i.test(text) ? 'ru-RU' : 'en-US'
    function finish(failed = false) {
      if (current?.utterance !== utterance) return
      current = null
      own.current = null
      setPlaying(false)
      if (failed) setError('Не удалось воспроизвести речь. Проверьте доступные голоса браузера.')
    }
    utterance.onend = () => finish()
    utterance.onerror = event => finish(event.error !== 'interrupted' && event.error !== 'canceled')
    own.current = utterance
    current = { utterance, finish }
    setPlaying(true)
    try {
      window.speechSynthesis.speak(utterance)
    } catch {
      finish(true)
    }
  }

  return <>
    <button type="button" className="secondary" aria-pressed={playing} onClick={toggle}>
      {playing ? <Square size={16}/> : <Volume2 size={16}/>}
      {playing ? 'Остановить' : 'Озвучить объяснение'}
    </button>
    {error && <p role="status">{error}</p>}
  </>
}

import { useLanguage } from './useLanguage'
import { liveDictation } from './dictation'
import { useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
export function Microphone({
  live,
  hasFile,
  onAudio,
  disabled,
  onRecording,
}: {
  live: boolean
  hasFile: boolean
  onRecording: (recording: boolean) => void
  onAudio: (file?: File, transcript?: string) => void
  disabled: boolean
}) {
  const { t, language } = useLanguage()
  const recorder = useRef<MediaRecorder | null>(null)
  const [state, setState] = useState<
    'idle' | 'asking' | 'recording' | 'finishing'
  >('idle')
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')

  const [partial, setPartial] = useState('')
  const session = useRef<Awaited<ReturnType<typeof liveDictation>> | undefined>(
    undefined,
  )
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
      session.current?.cancel()
      const r = recorder.current
      if (r) {
        r.onstop = null
        r.stream.getTracks().forEach((t) => t.stop())
      }
    }
  }, [])
  useEffect(() => {
    if (state !== 'recording') return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    const stop = setTimeout(() => recorder.current?.stop(), 175000)
    return () => {
      clearInterval(timer)
      clearTimeout(stop)
    }
  }, [state])
  async function start() {
    if (
      hasFile &&
      !window.confirm(
        t('¿Reemplazar el audio seleccionado por una nueva grabación?'),
      )
    )
      return
    onRecording(true)
    setState('asking')
    setError('')
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!active.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      setPartial('')
      if (live) {
        session.current = await liveDictation(
          stream,
          setPartial,
          language,
        ).catch(() => undefined)
        if (!active.current) {
          session.current?.cancel()
          stream.getTracks().forEach((t) => t.stop())
          return
        }
      }
      const r = new MediaRecorder(stream)
      recorder.current = r
      const chunks: Blob[] = []
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      r.onstop = async () => {
        setState('finishing')
        const result = session.current?.finish()

        r.stream.getTracks().forEach((t) => t.stop())
        const transcript = await result
        session.current = undefined
        if (!active.current) return
        onRecording(false)
        setState('idle')
        if (!chunks.length) {
          setError('No se capturó audio. Revisa el micrófono.')
          return
        }
        const file = new File(
          chunks,
          (language === 'en' ? 'dictation.' : 'dictado.') +
            (r.mimeType.includes('mp4') ? 'mp4' : 'webm'),
          { type: r.mimeType },
        )

        onAudio(file, transcript)
        if (live && !transcript)
          setError(
            'No se completó el avance. Al extraer se procesará la grabación completa.',
          )
      }
      r.start()
      setSeconds(0)

      onAudio()
      setState('recording')
    } catch {
      session.current?.cancel()
      stream?.getTracks().forEach((t) => t.stop())
      onRecording(false)
      setState('idle')
      setError(
        'No se pudo acceder al micrófono. Comprueba los permisos o carga un archivo.',
      )
    }
  }
  return (
    <div className="mic">
      <button
        type="button"
        className={state === 'recording' ? 'stop' : 'primary'}
        disabled={disabled || state === 'asking'}
        onClick={() =>
          state === 'finishing'
            ? session.current?.cancel()
            : state === 'recording'
              ? recorder.current?.stop()
              : void start()
        }
      >
        {state === 'finishing' ? (
          t('Cancelar transcripción')
        ) : state === 'recording' ? (
          <>
            <Square /> {t('Detener ·')} {seconds} s
          </>
        ) : (
          <>
            <Mic />
            {state === 'asking'
              ? t('Esperando permiso…')
              : hasFile
                ? t('Volver a grabar')
                : t('Grabar dictado')}
          </>
        )}
      </button>

      {state === 'recording' && live && (
        <p role="status">
          {partial
            ? t('Avance provisional · ') + partial
            : t('Dicta con pausas. El texto aparecerá por bloques.')}
        </p>
      )}
      {state === 'finishing' && (
        <p role="status">{t('Completando la transcripción…')}</p>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </div>
  )
}

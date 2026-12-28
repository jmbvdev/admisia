import { scheduleSpeech } from './audio/speechIdle'
import { browserDictation, speechEngine } from './audio/browserSpeech'
import { useLanguage } from '../../shared/i18n/useLanguage'
import { liveDictation } from './audio/dictation'
import { useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
export function Microphone({
  live,
  browser,
  hasFile,
  onAudio,
  disabled,
  onRecording,
}: {
  live: boolean
  browser: boolean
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
  const [warm, setWarm] = useState<'idle' | 'loading' | 'ready' | 'deferred'>(
    'idle',
  )
  const prepared = useRef<ReturnType<typeof speechEngine> | null>(null)
  const expiry = useRef<number | undefined>(undefined)
  function takePrepared() {
    window.clearTimeout(expiry.current)
    const engine = prepared.current
    prepared.current = null
    return engine ?? undefined
  }
  const canPrepare = browser && !hasFile && !disabled
  if (!canPrepare && warm !== 'idle') setWarm('idle')
  useEffect(() => {
    if (!canPrepare) takePrepared()?.close()
  }, [canPrepare])
  useEffect(() => {
    if (!canPrepare || state !== 'idle' || prepared.current) return
    async function prepare() {
      let engine: ReturnType<typeof speechEngine> | undefined
      setWarm('loading')
      try {
        engine = speechEngine(language, AbortSignal.timeout(900000))
        prepared.current = engine
        await engine.prepare()
        // Recording may already own this worker, even while it is loading.
        if (prepared.current !== engine) return
        setWarm('ready')
        expiry.current = window.setTimeout(() => {
          takePrepared()?.close()
          setWarm('deferred')
        }, 300000)
      } catch {
        if (engine && prepared.current !== engine) return
        takePrepared()?.close()
        setWarm('deferred')
      }
    }
    return scheduleSpeech(prepare, () => setWarm('deferred'))
  }, [canPrepare, state, language])
  const session = useRef<
    { cancel: () => void; finish: (file: File) => Promise<string> } | undefined
  >(undefined)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
      takePrepared()?.close()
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
      if (live || browser) {
        setWarm('idle')
        session.current = await (
          browser
            ? browserDictation(stream, setPartial, language, takePrepared())
            : liveDictation(stream, setPartial, language)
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
        const file = new File(
          chunks,
          (language === 'en' ? 'dictation.' : 'dictado.') +
            (r.mimeType.includes('mp4') ? 'mp4' : 'webm'),
          { type: r.mimeType },
        )

        const result = chunks.length
          ? session.current?.finish(file)
          : session.current?.cancel()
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
        onAudio(file, transcript || undefined)
        if (browser && !transcript)
          setError(
            'Grabación guardada en esta pestaña. Pulsa Transcribir para volver a intentarlo.',
          )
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
    <>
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

        {state === 'recording' && (live || browser) && (
          <p role="status">
            {partial
              ? t('Avance provisional · ') + partial
              : t('Dicta con pausas. El texto aparecerá por bloques.')}
          </p>
        )}
        {state === 'finishing' && (
          <p role="status">
            {t('Completando la transcripción…')}{' '}
            {browser && partial && t('Avance provisional · ') + partial}
          </p>
        )}
        {error && <p role="alert">{t(error)}</p>}
      </div>
      {canPrepare && state === 'idle' && (
        <div className="prepareSpeech" role="status">
          {t(
            warm === 'ready'
              ? 'Listo para dictar'
              : warm === 'loading'
                ? 'Preparando dictado…'
                : warm === 'deferred'
                  ? 'El modelo se cargará al grabar'
                  : 'Preparación automática',
          )}
        </div>
      )}
    </>
  )
}

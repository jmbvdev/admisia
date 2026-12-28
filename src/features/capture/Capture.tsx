import { Camera } from './Camera'
import { recognize } from './extraction/recognize'
import { browserRows } from './extraction/browserRows'
import { readIdentityDocument } from './extraction/identityDocument'
import { useLanguage } from '../../shared/i18n/useLanguage'
import { useEffect, useRef, useState } from 'react'
import { Upload, LoaderCircle, X } from 'lucide-react'
import { Microphone } from './Microphone'
import { samplePath, sampleText } from '../../fixtures/samples'
import { localNotes } from './extraction/localNotes'
import { configured, gradio } from './extraction/gradio'
import { device } from './extraction/device'
import { fields, labels, type Patient, type Kind } from '../../domain/admissions'

type Input = { file?: File; note: string; transcript?: string }
export type Entry = {
  rows: Patient[]
  input?: Input
  setInput: (input: Input) => void
  kind: Kind
  ready: boolean
  load: (text: string, rows: Patient[], mode: string) => void
  setLocked: (value: boolean) => void
  canReplace: () => Promise<boolean>
}
function Preview({ file, kind }: { file: File; kind: Kind }) {
  const { t } = useLanguage()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const media = ref.current?.querySelector('audio,img')
    const url = URL.createObjectURL(file)
    if (media) media.setAttribute('src', url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  return (
    <div ref={ref} className="preview">
      {kind === 'audio' ? (
        <audio aria-label={t('Escuchar dictado')} controls />
      ) : (
        <img src={undefined} alt={t('Papeleta seleccionada')} />
      )}
    </div>
  )
}
const steps: Record<string, string> = {
  speechModel: 'Cargando el modelo de voz',
  ocr: 'Leyendo la papeleta',
  prepare: 'Preparando la fuente',
  transcribe: 'Transcribiendo el audio',
  extract: 'Extrayendo pacientes',
  validate: 'Validando los campos',
  done: 'Listo para revisar',
}
function Progress({ stage, cancel }: { stage: string; cancel: () => void }) {
  const { t } = useLanguage()
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="progress">
      <div role="status">
        <LoaderCircle />
        {t(steps[stage])}…
      </div>
      <div className="between">
        <span>{seconds} s</span>
        <button type="button" onClick={cancel}>
          <X />
          {t('Cancelar')}
        </button>
      </div>
    </div>
  )
}
export function Capture({
  rows,
  kind,
  ready,
  load,
  setLocked,
  canReplace,
  input,
  setInput,
}: Entry) {
  const { t, language } = useLanguage()
  const request = useRef<AbortController | null>(null)
  const file = input?.file
  const note = input?.note ?? ''
  function setFile(file?: File, transcript?: string) {
    setInput({ note, file, transcript: transcript || undefined })
  }
  const [error, setError] = useState('')
  const [recording, setRecording] = useState(false)
  const [stage, setStage] = useState('')

  const busy = !!stage && stage !== 'done'
  const remote = !ready && configured(kind)
  const browser = !ready && !remote && kind !== 'note'
  const enabled = ready || remote || browser
  useEffect(() => () => request.current?.abort(), [])
  function record(value: boolean) {
    setRecording(value)
    setLocked(value)
    setError('')
    setStage('')
  }
  function cancel() {
    request.current?.abort()
    request.current = null
    setLocked(false)
    setStage('')
    setError('Extracción cancelada. Puedes volver a intentarlo.')
  }
  async function run({ example = false, readAgain = false } = {}) {
    if (!(await canReplace())) return
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    function change(stage: string) {
      if (!signal.aborted) setStage(stage)
    }
    setStage('prepare')
    setLocked(true)
    setError('')
    try {
      let sourceFile = file
      if (example && kind !== 'note') {
        const path = samplePath(kind, language)
        const response = await fetch('/' + path, { signal })
        if (!response.ok) throw Error('sample')
        const blob = await response.blob()
        sourceFile = new File([blob], path, { type: blob.type })
      }
      if (sourceFile && sourceFile.size > 25000000) throw Error('size')
      if (browser && sourceFile) {
        const text =
          !example && !readAgain && input?.transcript !== undefined
            ? input.transcript.trim()
            : await recognize(sourceFile, kind, language, signal, change)
        signal.throwIfAborted()
        if (!text) throw Error('empty')
        setInput({ note, file: sourceFile, transcript: text })
        const identity = kind === 'slip' ? readIdentityDocument(text) : null
        load(
          identity ? (identity.name ?? '') : text,
          browserRows(text, kind, language),
          'En el navegador',
        )
        setStage('done')
        return
      }
      const extractor = ready ? device : remote ? gradio : localNotes
      if (!ready) change('extract')
      const useDraft =
        ready && kind === 'audio' && !example && !!input?.transcript?.trim()
      const result = await extractor.extract({
        language,
        kind: useDraft ? 'note' : kind,
        text: useDraft
          ? input!.transcript!
          : example
            ? sampleText(kind, language)
            : note,
        file: sourceFile,
        signal,
        onStage: change,
      })
      if (signal.aborted) return
      load(
        result.text,
        result.rows,
        ready ? 'IA local' : remote ? 'Gradio' : 'Reglas locales',
      )
      setStage('done')
    } catch (e) {
      if (signal.aborted) return
      setStage('')
      const code = e instanceof Error ? e.message : ''
      setError(
        e instanceof Error && e.name === 'TimeoutError'
          ? 'La extracción tardó demasiado. Vuelve a intentarlo con una fuente más breve.'
          : code === '413'
            ? 'El archivo procesado supera el límite del motor local. Prueba con una imagen más pequeña.'
            : code === 'sample'
              ? 'No se pudo cargar el archivo de ejemplo. Vuelve a intentarlo.'
              : code === '409'
                ? 'El motor está ocupado. Espera a que termine la otra extracción.'
                : code === 'duration' || code === 'size'
                  ? 'Usa un archivo de hasta 25 MB y un audio de menos de 3 minutos.'
                  : browser
                    ? code === 'speech'
                      ? 'No se pudo cargar el modelo de voz. Comprueba la conexión o usa una nota.'
                      : 'No se pudo leer la fuente. Prueba otra grabación o una foto más nítida.'
                    : enabled
                      ? 'No se pudo validar la extracción. Prueba con una fuente más clara o breve.'
                      : 'Revisa el formato y la fecha. Deja en blanco los campos desconocidos.',
      )
    } finally {
      if (!signal.aborted) {
        request.current = null
        setLocked(false)
      }
    }
  }
  const missing =
    browser && stage === 'done'
      ? fields.filter((key) => rows.some((row) => !row[key]))
      : []
  const identity =
    kind === 'slip' && input?.transcript
      ? readIdentityDocument(input.transcript)
      : null
  const empty =
    missing.length === fields.length &&
    rows.every((row) => fields.every((key) => !row[key]))
  return (
    <div className="captureBox">
      {remote && (
        <p>
          {t(
            'Al extraer enviarás el contenido a Hugging Face. Solo datos ficticios.',
          )}
        </p>
      )}
      {kind === 'note' ? (
        <>
          <label>
            {t('Nota administrativa')}
            <textarea
              disabled={busy}
              value={note}
              onChange={(e) => {
                setInput({ note: e.target.value })
                setStage('')
              }}
              maxLength={5000}
              rows={3}
              placeholder={
                enabled
                  ? t('Escribe o pega una nota ficticia…')
                  : t('Eva Sol | | Pediatría | Control')
              }
            />
          </label>
          {!enabled && (
            <p>
              {t(
                'Escribe una cita por línea, en una frase o con el formato Nombre | AAAA-MM-DD | servicio | motivo.',
              )}
            </p>
          )}
        </>
      ) : (
        <div className="inputs">
          {kind === 'audio' && (
            <Microphone
              key={language}
              live={ready}
              browser={browser}
              hasFile={!!file}
              disabled={busy}
              onAudio={setFile}
              onRecording={record}
            />
          )}
          {kind === 'slip' && (
            <Camera
              disabled={busy}
              onPhoto={(photo) => {
                setFile(photo)
                setStage('')
                setError('')
              }}
            />
          )}
          <label className="upload">
            <Upload />
            {kind === 'audio' ? t('Subir audio') : t('Cargar papeleta')}
            <input
              type="file"
              disabled={busy || recording}
              accept={kind === 'audio' ? 'audio/*' : 'image/*'}
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  setFile(e.target.files[0])
                  setStage('')
                  setError('')
                }
                e.target.value = ''
              }}
            />
          </label>
        </div>
      )}
      {browser && !busy && !recording && !input?.transcript && (
        <p className="browserHint">
          {kind === 'audio'
            ? t(
                'Puedes grabar de inmediato. El audio se procesa aquí. Primera descarga de unos 100 MB.',
              )
            : t(
                'Usa una foto nítida con texto impreso. La imagen se procesa en tu dispositivo.',
              )}
        </p>
      )}
      {file && !recording && (
        <>
          <Preview file={file} kind={kind} />
          {input?.transcript !== undefined && (
            <label>
              {kind === 'audio'
                ? t('Transcripción revisable')
                : t('Texto reconocido')}
              <textarea
                disabled={busy}
                rows={5}
                value={input.transcript}
                onChange={(e) => {
                  setInput({ ...input, transcript: e.target.value })
                  setStage('')
                }}
              />
            </label>
          )}
          <p className="filename">{file.name}</p>
          {identity && stage === 'done' && (
            <div>
              <p role="status" className="incomplete">
                {identity.number ? (
                  <>
                    {t('Número de documento leído:')} {identity.number}.{' '}
                    {t(
                      'Verifica el documento. Sus fechas no se usan como fechas de cita.',
                    )}
                  </>
                ) : (
                  t(
                    'No se pudo leer el número completo. Corrige el texto con el número y su letra, o vuelve a leer la imagen.',
                  )
                )}
              </p>
              {!identity.number && (
                <button
                  className="sampleRun"
                  type="button"
                  onClick={() => run({ readAgain: true })}
                >
                  {t('Volver a leer la imagen')}
                </button>
              )}
            </div>
          )}
        </>
      )}
      {busy ? (
        <Progress stage={stage} cancel={cancel} />
      ) : (
        <>
          {(file || kind === 'note') && (
            <button
              className="primary capture"
              disabled={
                recording ||
                (kind === 'note' && !note.trim()) ||
                (browser &&
                  input?.transcript !== undefined &&
                  !input.transcript.trim())
              }
              onClick={() => run()}
            >
              {browser && input?.transcript === undefined
                ? kind === 'audio'
                  ? t('Transcribir')
                  : t('Leer papeleta')
                : identity
                  ? t('Actualizar datos del documento')
                  : t('Extraer pacientes')}
            </button>
          )}
          {enabled && !recording && !file && (
            <button
              className="sampleRun"
              onClick={() => run({ example: true })}
            >
              {t('Procesar ejemplo con IA')}
            </button>
          )}
        </>
      )}
      {missing.length > 0 ? (
        <p role="status" className="incomplete">
          {empty ? (
            t(
              'No se reconoció ningún campo. Corrige el texto y vuelve a extraer o completa la fila a mano.',
            )
          ) : (
            <>
              {t('Campos por revisar')}:{' '}
              {missing.map((key) => t(labels[key])).join(' · ')}.
              {!identity &&
                missing.includes('date') &&
                ' ' +
                  t(
                    'Si hay fecha, comprueba el día, el mes y las cuatro cifras del año.',
                  )}
            </>
          )}
        </p>
      ) : (
        stage === 'done' && (
          <p role="status">
            {browser
              ? t('Revisa el texto y los campos propuestos antes de confirmar.')
              : t('Extracción lista para revisar.')}
          </p>
        )
      )}
      {error && <p role="alert">{t(error)}</p>}
    </div>
  )
}

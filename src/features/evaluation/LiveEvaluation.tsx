import { recognize } from '../capture/extraction/recognize'
import { browserRows } from '../capture/extraction/browserRows'
import { useLanguage } from '../../shared/i18n/useLanguage'
import { device } from '../capture/extraction/device'
import { useEffect, useRef, useState } from 'react'
import { configured, gradio } from '../capture/extraction/gradio'
import { kinds, reference, samples, samplePath, sampleText } from '../../fixtures/samples'
import type { Kind } from '../../domain/admissions'
import { evaluate } from '../../domain/scoring'

type Score =
  | string
  | { seconds: number; metrics: ReturnType<typeof evaluate> }
  | { code: string }

export function LiveEvaluation({ ready }: { ready: boolean }) {
  const { t, language } = useLanguage()
  const [scores, setScores] = useState<Partial<Record<Kind, Score>>>({})
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  function describe(score?: Score) {
    if (!score) return ''
    if (typeof score === 'string') return t(score)
    if ('code' in score) return t('Error del servicio') + ': ' + score.code
    const { seconds, metrics: m } = score
    const pending = m.unknown ? m.pending + '/' + m.unknown : t('No aplica')
    return `${seconds} s · ${t('Exactas')}: ${m.exact}/${m.total}. ${t('Ambiguos pendientes')}: ${pending}.`
  }
  async function run(kind: Kind) {
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    setBusy(true)
    const start = performance.now()
    setScores((prev) => ({ ...prev, [kind]: 'Procesando…' }))
    let result: Score
    try {
      const path = kind === 'note' ? '' : samplePath(kind, language)
      const blob =
        kind !== 'note'
          ? await (await fetch('/' + path, { signal })).blob()
          : null
      const file = blob
        ? new File([blob], path, { type: blob.type })
        : undefined
      const rows =
        !ready && !configured(kind) && kind !== 'note' && file
          ? browserRows(
              await recognize(file, kind, language, signal, () => {}),
              kind,
              language,
            )
          : (
              await (ready ? device : gradio).extract({
                kind,
                language,
                signal,
                text: kind === 'note' ? sampleText('note', language) : '',
                file,
              })
            ).rows
      signal.throwIfAborted()
      const m = evaluate(reference(kind, language), rows)
      result = {
        seconds: Math.round((performance.now() - start) / 1000),
        metrics: m,
      }
    } catch (error) {
      result = signal.aborted
        ? 'Medición cancelada.'
        : error instanceof Error && error.message === '409'
          ? 'El motor está ocupado. Espera a que termine la otra extracción.'
          : error instanceof Error && /^\d{3}$/.test(error.message)
            ? { code: error.message }
            : 'No se pudo validar la respuesta. Sin medición.'
    }
    setScores((prev) => ({ ...prev, [kind]: result }))
    setBusy(false)
  }
  const enabled = ready
    ? kinds
    : kinds.filter((k) => k !== 'note' || configured(k))
  return (
    <>
      <h2>{t('Modelos en vivo')}</h2>
      <p>
        {ready
          ? t('Cada prueba procesa el ejemplo desde cero en este equipo.')
          : enabled.some(configured)
            ? t(
                'Cada prueba envía el ejemplo ficticio al servicio público configurado.',
              )
            : t(
                'Voz y lectura de imágenes en el navegador con extracción por reglas. La descarga inicial del modelo de voz es de unos 100 MB.',
              )}
      </p>
      {enabled.map((kind) => (
        <div key={kind}>
          <button className="outline" disabled={busy} onClick={() => run(kind)}>
            {t('Medir ·')} {t(samples[kind].label)}
          </button>
          <p role="status">{describe(scores[kind])}</p>
          {busy && scores[kind] === 'Procesando…' && (
            <button onClick={() => request.current?.abort()}>
              {t('Cancelar medición')}
            </button>
          )}
        </div>
      ))}
    </>
  )
}

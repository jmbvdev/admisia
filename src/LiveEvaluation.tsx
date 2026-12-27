import { device } from './device'
import { useEffect, useRef, useState } from 'react'
import { configured, gradio } from './gradio'
import { kinds, reference, samples } from './samples'
import { evaluate, type Kind } from './domain'

export function LiveEvaluation({ ready }: { ready: boolean }) {
  const [scores, setScores] = useState<Partial<Record<Kind, string>>>({})
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function run(kind: Kind) {
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    setBusy(true)
    const start = performance.now()
    setScores((prev) => ({ ...prev, [kind]: 'Procesando…' }))
    let result: string
    try {
      const path = kind === 'audio' ? 'dictado.wav' : 'papeleta.png'
      const blob =
        kind !== 'note'
          ? await (await fetch('/' + path, { signal })).blob()
          : null
      const { rows } = await (ready ? device : gradio).extract({
        kind,
        signal,
        text: kind === 'note' ? samples.note.text : '',
        file: blob ? new File([blob], path, { type: blob.type }) : undefined,
      })
      signal.throwIfAborted()
      const m = evaluate(reference(kind), rows)
      result = `${Math.round((performance.now() - start) / 1000)} s · Exactas: ${m.exact}/${m.total}. Ambiguos pendientes: ${m.unknown ? m.pending + '/' + m.unknown : 'no aplica'}.`
    } catch (error) {
      result = signal.aborted
        ? 'Medición cancelada.'
        : error instanceof Error && error.message === '409'
          ? 'El motor está ocupado. Espera a que termine la otra extracción.'
          : error instanceof Error && /^\d{3}$/.test(error.message)
            ? 'Error del servicio: ' + error.message
            : 'No se pudo validar la respuesta. Sin medición.'
    }
    setScores((prev) => ({ ...prev, [kind]: result }))
    setBusy(false)
  }
  const enabled = ready ? kinds : kinds.filter(configured)
  return (
    <>
      <h2>Modelos en vivo</h2>
      <p>
        {ready
          ? 'Cada prueba procesa el ejemplo desde cero en este equipo.'
          : enabled.length
            ? 'Cada prueba envía el ejemplo ficticio al servicio público configurado.'
            : 'Sin mediciones verificadas. Los ejemplos locales no miden la precisión de los modelos.'}
      </p>
      {enabled.map((kind) => (
        <div key={kind}>
          <button className="outline" disabled={busy} onClick={() => run(kind)}>
            Medir · {samples[kind].label}
          </button>
          <p role="status">{scores[kind]}</p>
          {busy && scores[kind] === 'Procesando…' && ready && (
            <button onClick={() => request.current?.abort()}>
              Cancelar medición
            </button>
          )}
        </div>
      ))}
    </>
  )
}

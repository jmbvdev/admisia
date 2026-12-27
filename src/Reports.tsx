import { useState } from 'react'
import { ArrowDown, ArrowUp, Download, Search } from 'lucide-react'
import { csv, evaluate, formatDate, selectRows, type Saved } from './domain'
import { kinds, demo, reference, samples } from './samples'
import { Badge } from './Badge'
import { LiveEvaluation } from './LiveEvaluation'

export function Records({ rows }: { rows: Saved[] }) {
  const [query, search] = useState('')
  const [service, filter] = useState('')
  const [state, review] = useState('')
  const [ascending, sort] = useState(true)
  const visible = selectRows(rows, query, service, state, ascending)
  const services = [...new Set(rows.map((r) => r.department).filter(Boolean))]
  const counts = new Map<string, number>()
  for (const row of visible) {
    const key = row.department || 'Sin servicio'
    counts.set(key, 1 + (counts.get(key) || 0))
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([csv(visible)], { type: 'text/csv;charset=utf-8' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'admisiones.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <section className="card report">
      <div className="filters">
        <label>
          <Search />
          <input
            type="search"
            placeholder="Buscar por nombre"
            aria-label="Buscar por nombre"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label="Servicio"
          value={service}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Todos los servicios</option>
          {services.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Estado"
          value={state}
          onChange={(e) => review(e.target.value)}
        >
          <option value="">Todos los estados</option>
          <option>Completo</option>
          <option>Pendiente</option>
        </select>
        <button
          className="primary"
          disabled={!visible.length}
          onClick={download}
        >
          <Download />
          Exportar CSV
        </button>
      </div>
      <div className="stats" aria-live="polite">
        {[
          ['Confirmados', visible.length],
          ['Sin fecha', visible.filter((r) => !r.date).length],
          ...counts,
        ].map(([label, count], i) => (
          <div key={i}>
            {label}
            <b>{count}</b>
          </div>
        ))}
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Paciente</th>
              <th aria-sort={ascending ? 'ascending' : 'descending'}>
                <button onClick={() => sort(!ascending)}>
                  Fecha de cita{ascending ? <ArrowUp /> : <ArrowDown />}
                </button>
              </th>
              <th>Servicio</th>
              <th>Motivo</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td data-label="Fecha">{formatDate(r.date)}</td>
                <td data-label="Servicio">{r.department || '—'}</td>
                <td data-label="Motivo">{r.reason || '—'}</td>
                <td>
                  <Badge row={r} saved />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p>
          {rows.length
            ? 'No hay coincidencias.'
            : 'Confirma tu primera selección en Revisión.'}
        </p>
      )}
    </section>
  )
}

export function Evaluation({ ready }: { ready: boolean }) {
  return (
    <section className="card report">
      <h2>Ejemplos locales · Sin inferencia</h2>
      <p>
        Se comparan el nombre, la fecha, el servicio y el motivo por orden de
        mención. Los campos ambiguos se cuentan aparte.
      </p>
      <div className="scroll">
        <table className="evaluationTable">
          <thead>
            <tr>
              <th scope="col">Fuente</th>
              <th scope="col" aria-label="Coincidencias exactas">
                <span>Coincidencias exactas</span>
                <span className="compactLabel">Aciertos</span>
              </th>
              <th scope="col" aria-label="Ambiguos pendientes">
                <span>Ambiguos pendientes</span>
                <span className="compactLabel">Pendientes</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {kinds.map((k) => {
              const m = evaluate(reference(k), demo(k))
              return (
                <tr key={k}>
                  <td>{samples[k].label}</td>
                  <td>
                    {m.exact} / {m.total}
                  </td>
                  <td>
                    {m.unknown ? m.pending + ' / ' + m.unknown : 'No aplica'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <LiveEvaluation ready={ready} />
    </section>
  )
}

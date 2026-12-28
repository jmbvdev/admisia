import { useLanguage } from '../../shared/i18n/useLanguage'
import { useState } from 'react'
import { ArrowDown, ArrowUp, Download, Search } from 'lucide-react'
import { complete, formatDate, type Saved } from '../../domain/admissions'
import { csv, selectRows } from './recordsModel'
import { Badge } from '../../shared/ui/Badge'

export function Records({ rows }: { rows: Saved[] }) {
  const { t, language } = useLanguage()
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
      new Blob([csv(visible, language)], { type: 'text/csv;charset=utf-8' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = language === 'es' ? 'admisiones.csv' : 'admissions.csv'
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
            placeholder={t('Buscar por nombre')}
            aria-label={t('Buscar por nombre')}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label={t('Servicio')}
          value={service}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">{t('Todos los servicios')}</option>
          {services.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label={t('Estado')}
          value={state}
          onChange={(e) => review(e.target.value)}
        >
          <option value="">{t('Todos los estados')}</option>
          <option value="Completo">{t('Completo')}</option>
          <option value="Pendiente">{t('Pendiente')}</option>
        </select>
        <button
          className="primary"
          disabled={!visible.length}
          onClick={download}
        >
          <Download />
          {t('Exportar CSV')}
        </button>
      </div>
      <div className="stats" aria-live="polite">
        {[
          [t('Confirmados'), visible.length],
          [t('Sin fecha'), visible.filter((r) => !r.date).length],
          ...counts,
        ].map(([label, count], i) => (
          <div key={i}>
            {label}
            <b>{count}</b>
          </div>
        ))}
      </div>
      <div
        className="scroll"
        role="region"
        aria-label={t('Registros de admisión')}
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              <th>{t('Paciente')}</th>
              <th aria-sort={ascending ? 'ascending' : 'descending'}>
                <button onClick={() => sort(!ascending)}>
                  {t('Fecha de cita')}
                  {ascending ? <ArrowUp /> : <ArrowDown />}
                </button>
              </th>
              <th>{t('Servicio')}</th>
              <th>{t('Motivo')}</th>
              <th>{t('Estado')}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td data-label={t('Fecha')}>{formatDate(r.date, language)}</td>
                <td data-label={t('Servicio')}>{r.department || '—'}</td>
                <td data-label={t('Motivo')}>{r.reason || '—'}</td>
                <td>
                  <Badge ready={complete(r)} saved />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p>
          {rows.length
            ? t('No hay coincidencias.')
            : t('Confirma tu primera selección en Revisión.')}
        </p>
      )}
    </section>
  )
}

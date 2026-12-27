import { Users, ChartNoAxesColumn, ChartPie, TriangleAlert } from 'lucide-react'
import { complete, type Patient } from './domain'
import type { Filter } from './review'
export function Summary({
  rows,
  filter,
  change,
}: {
  rows: Patient[]
  filter: Filter
  change: (f: Filter) => void
}) {
  function control(key: Filter) {
    return { 'aria-pressed': filter === key, onClick: () => change(key) }
  }
  const done = rows.filter(complete).length
  const percent = rows.length ? Math.round((done / rows.length) * 100) : 0
  const services = new Map<string, number>()
  rows.forEach((r) => {
    const key = r.department || 'Sin servicio'
    services.set(key, (services.get(key) ?? 0) + 1)
  })
  return (
    <>
      <div className="overview">
        <section className="card total">
          <h2>
            <Users />
            Pacientes en revisión
          </h2>
          <div className="between">
            <button {...control('Todos')} aria-label="Todos">
              <b>{rows.length}</b>
            </button>
            <button {...control('Pendientes')} className="pending">
              <span>
                <TriangleAlert />
                {rows.length - done}{' '}
                {rows.length - done === 1 ? 'pendiente' : 'pendientes'}
              </span>
            </button>
          </div>
          <div className="split">
            <button {...control('Con fecha')}>
              Con fecha <strong>{rows.filter((r) => r.date).length}</strong>
            </button>
            <button {...control('Sin fecha')}>
              Sin fecha <strong>{rows.filter((r) => !r.date).length}</strong>
            </button>
          </div>
        </section>
        <section className="card distribution">
          <h2>
            <ChartNoAxesColumn />
            Pacientes por servicio
          </h2>
          <div>
            {[...services].map(([label, n]) => (
              <button
                className="serviceBar"
                {...control(`Servicio: ${label}`)}
                key={label}
              >
                <span title={label}>{label}</span>
                <div>
                  <i style={{ width: (100 * n) / rows.length + '%' }} />
                </div>
                <b>{n}</b>
              </button>
            ))}
            {!rows.length && <p>Sin citas en revisión</p>}
          </div>
        </section>
        <section className="card gauge">
          <h2>
            <ChartPie />
            Registros completos
          </h2>
          <button
            className="dial"
            {...control('Completos')}
            aria-label="Completos"
          >
            <svg viewBox="0 0 220 112" aria-hidden="true">
              {Array.from({ length: 101 }, (_, i) => (
                <path
                  key={i}
                  d="M 4 109 H 36"
                  stroke={
                    i < percent || percent === 100 ? '#6bd4a2' : '#edf0f3'
                  }
                  strokeWidth="2.3"
                  transform={'rotate(' + i * 1.8 + ' 110 109)'}
                />
              ))}
              <path
                d="M 43 109 A67 67 0 0 1 177 109"
                stroke="#dce1e6"
                fill="none"
              />
              <path
                d="M 39 105 L 46 109 L 39 113Z"
                fill="#19263c"
                transform={'rotate(' + percent * 1.8 + ' 110 109)'}
              />
            </svg>
            <b>
              {percent}
              <small>%</small>
            </b>
          </button>
          <p>
            {done} de {rows.length} listos para confirmar
          </p>
        </section>
      </div>
      <label className="mobile-service">
        Servicio
        <select
          value={filter.startsWith('Servicio: ') ? filter : 'Todos'}
          onChange={(event) => change(event.target.value as Filter)}
        >
          <option value="Todos">Todos los servicios</option>
          {[...services].map(([label, count]) => (
            <option key={label} value={'Servicio: ' + label}>
              {label} ({count})
            </option>
          ))}
        </select>
      </label>
    </>
  )
}

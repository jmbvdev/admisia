import { LanguageSwitch } from './language'
import { useLanguage } from './useLanguage'
import {
  restore,
  localizeExamples,
  example,
  draftKey,
  evidence,
  matches,
  type Filter,
  type Draft,
} from './review'
import { Summary } from './Summary'
import { Cpu, Info, CalendarDays } from 'lucide-react'
import { useRef, useState, useEffect } from 'react'
import {
  ClipboardCheck,
  Users,
  ChartNoAxesColumn,
  FlaskConical,
  RotateCcw,
  Sparkles,
  Check,
  Pencil,
  Quote,
  ShieldCheck,
  CheckCircle2,
  Database,
  ArrowRight,
} from 'lucide-react'
import { SourcePanel } from './SourcePanel'
import { Records, Evaluation } from './Reports'
import { About } from './About'

import {
  complete,
  fields,
  formatDate,
  labels,
  recordSchema,
  storageKey,
  type Kind,
  type Patient,
  type Saved,
} from './domain'
import { Badge } from './Badge'
import './App.css'
import './dashboard.css'
import './review.css'
import './workspace.css'

const pages = [
  {
    name: 'Revisión',
    icon: ClipboardCheck,
    title: 'Revisión de admisiones',
  },
  {
    name: 'Registros',
    icon: Users,
    title: 'Registros de admisión',
    description: 'Consulta las citas confirmadas y exporta la selección.',
  },
  {
    name: 'Evaluación',
    icon: ChartNoAxesColumn,
    title: 'Evaluación de la extracción',
    description: 'Resultados antes de la revisión humana.',
  },
  {
    name: 'Acerca de',
    icon: Info,
    title: 'Sobre admisia.ai',
  },
]
function read() {
  try {
    return recordSchema
      .array()
      .parse(JSON.parse(localStorage.getItem(storageKey) ?? '[]'))
  } catch {
    return null
  }
}

function App() {
  const { t, language } = useLanguage()
  const [today] = useState(() => new Date())
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) return
    fetch('/api/local/status')
      .then((r) => r.json())
      .then((data) => setReady(data.ready === true))
      .catch(() => setReady(false))
  }, [])
  const [page, setPage] = useState(0)
  const [session, setSession] = useState(() => restore(language))
  const [unsynced, setUnsynced] = useState(false)
  const [inputs, setInputs] = useState<
    Partial<Record<Kind, { file?: File; note: string; transcript?: string }>>
  >({})
  function setInput(value: { file?: File; note: string; transcript?: string }) {
    setInputs((prev) => ({ ...prev, [kind]: value }))
  }
  const [locked, setLocked] = useState(false)
  const [filter, setFilter] = useState<Filter>('Todos')
  const [active, setActive] = useState<number | null>(null)
  const kind = session.kind
  const draft = session[kind]
  const { mode, rows, original, excluded, text } = draft
  function update(next: Partial<Draft>, key = kind) {
    const value = { ...session, kind: key, [key]: { ...session[key], ...next } }
    setSession(value)
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(value))
      setUnsynced(false)
    } catch {
      setUnsynced(true)
    }
  }
  function setExcluded(list: number[]) {
    update({ excluded: list })
  }
  const visible = rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => matches(r, filter))
  const selected = visible
    .filter(({ i }) => !excluded.includes(i))
    .map(({ r }) => r)
  function changeFilter(next: Filter) {
    setFilter(next === filter ? 'Todos' : next)
    setActive(null)
  }
  const [resetKey, setResetKey] = useState(0)
  const discard = useRef<HTMLDialogElement>(null)
  function canReplace(reset = false): Promise<boolean> {
    const input = inputs[kind]
    if (!draft.dirty && !(reset && (input?.note || input?.file)))
      return Promise.resolve(true)
    return new Promise((resolve) => {
      const dialog = discard.current!
      dialog.returnValue = ''
      dialog.addEventListener(
        'close',
        () => resolve(dialog.returnValue === 'discard'),
        { once: true },
      )
      dialog.showModal()
    })
  }
  async function reset() {
    if (await canReplace(true)) {
      setInput({ note: '' })
      setResetKey((k) => k + 1)
      update(example(kind, language))
      clearView()
    }
  }
  function clearView() {
    setCount(0)
    setActive(null)
    setFilter('Todos')
    setEditing(0)
    setError('')
  }
  function load(body: string, data: Patient[], source: string) {
    update({
      text: body,
      rows: data,
      original: data,
      mode: source,
      excluded: [],
      dirty: true,
    })
    clearView()
  }
  function choose(k: Kind) {
    if (k !== kind) {
      update({}, k)
      clearView()
    }
  }
  const [records, setRecords] = useState<Saved[] | null>(read)
  const [editing, setEditing] = useState(0)
  const [error, setError] = useState('')
  const [count, setCount] = useState(0)
  const editor = useRef<HTMLDialogElement>(null)
  const confirmation = useRef<HTMLDialogElement>(null)
  const pending = selected.filter((r) => !complete(r)).length
  function save() {
    const latest = read()
    if (!latest) {
      setError(
        'No se puede leer el almacenamiento local. No se han sobrescrito datos.',
      )
      return
    }
    try {
      const next = [
        ...latest,
        ...selected.map((r) =>
          recordSchema.parse({ ...r, id: crypto.randomUUID() }),
        ),
      ]
      localStorage.setItem(storageKey, JSON.stringify(next))
      setRecords(next)
      setCount(selected.length)
      const keep = (_: Patient, i: number) => !selected.includes(rows[i])
      const remaining = rows.filter(keep)
      update({
        rows: remaining,
        original: original.filter(keep),
        excluded: [],
        dirty: remaining.length > 0 && draft.dirty,
      })
      setActive(null)
      setFilter('Todos')
      setEditing(0)
      setError('')
      confirmation.current?.close()
    } catch {
      setError(
        'No se pudo guardar. Revisa los nombres y el almacenamiento local.',
      )
    }
  }
  const current = pages[page]
  return (
    <>
      <dialog ref={discard} aria-labelledby="discardTitle">
        <form method="dialog">
          <h2 id="discardTitle">{t('¿Reemplazar este borrador?')}</h2>
          <p>
            {t(
              'Se perderán los cambios sin confirmar de esta fuente. Los registros guardados se conservarán.',
            )}
          </p>
          <footer>
            <button value="keep">{t('Conservar borrador')}</button>
            <button className="stop" value="discard">
              {t('Reemplazar')}
            </button>
          </footer>
        </form>
      </dialog>
      <header>
        <div className="wrap bar">
          <div className="brand">
            <img src="/favicon.svg" alt="" />
            admisia.ai
          </div>
          <nav aria-label={t('Principal')}>
            {pages.map(({ name, icon: Icon }, i) => (
              <button
                key={name}
                disabled={locked}
                onClick={() => {
                  setPage(i)
                  window.scrollTo(0, 0)
                }}
                aria-current={page === i ? 'page' : undefined}
              >
                <Icon aria-hidden="true" />
                {t(name)}
              </button>
            ))}
          </nav>
          <LanguageSwitch
            disabled={locked}
            onChange={(next) => {
              const localized = localizeExamples(session, next)
              if (localized[kind] !== draft) clearView()
              setSession(localized)
            }}
          />
          <div className="engine" data-ready={ready}>
            <Cpu />
            {ready ? t('IA disponible') : t('En el navegador')}
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="toolbar between">
          <div className="pageTitle">
            <h1>{t(current.title)}</h1>
            {current.description && <p>{t(current.description)}</p>}
          </div>
          <div className="account">
            {page === 0 && (
              <span>
                <FlaskConical />
                {mode === 'Demo' ? t('Datos de ejemplo') : t(mode)}
              </span>
            )}
            <div className="today">
              <CalendarDays />
              {today.toLocaleDateString(language === 'es' ? 'es-ES' : 'en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </div>
            <b>JM</b>
          </div>
        </div>
        {unsynced && (
          <p role="alert">
            {t('No se pudo guardar el borrador. Mantén abierta esta pestaña.')}
          </p>
        )}
        {page === 0 && (
          <Summary rows={rows} filter={filter} change={changeFilter} />
        )}
        {page === 0 ? (
          <div className="workspace">
            <SourcePanel
              key={kind + resetKey}
              {...{
                kind,
                rows,
                text,
                choose,
                load,
                ready,
                mode,
                setLocked,
                canReplace,
                locked,
                setInput,
                input: inputs[kind],
              }}
              highlight={
                active === null ? '' : evidence(text, original[active])
              }
            />
            <section
              className="card proposals"
              aria-label={t('Revisión de pacientes')}
            >
              <div className="between top">
                <h2>
                  <Users />
                  {t('Pacientes')} <small>{visible.length}</small>
                </h2>
                <span className="demo">
                  <Sparkles />
                  {draft.dirty
                    ? t('Borrador')
                    : mode === 'Demo'
                      ? t('Ejemplo')
                      : t(mode)}
                  <button
                    title={t('Reiniciar ejemplo')}
                    aria-label={t('Reiniciar ejemplo')}
                    disabled={locked}
                    onClick={reset}
                  >
                    <RotateCcw />
                  </button>
                </span>
              </div>
              {count > 0 && (
                <div role="status" className="success">
                  <CheckCircle2 />
                  {t('Registros guardados:')} {count}
                  <button disabled={locked} onClick={() => setPage(1)}>
                    {t('Ver registros')} <ArrowRight />
                  </button>
                </div>
              )}
              {filter !== 'Todos' && (
                <div className="filterline">
                  <button onClick={() => changeFilter('Todos')}>
                    {filter.startsWith('Servicio: ')
                      ? t('Servicio: ') +
                        (filter === 'Servicio: Sin servicio'
                          ? t('Sin servicio')
                          : filter.slice('Servicio: '.length))
                      : t(filter)}{' '}
                    · {visible.length} ×
                  </button>
                </div>
              )}
              {!rows.length && (
                <button
                  className="outline restart"
                  disabled={locked}
                  onClick={reset}
                >
                  {t('Volver al ejemplo')}
                </button>
              )}
              {rows.length > 0 && (
                <>
                  <div className="grid head">
                    <input
                      type="checkbox"
                      aria-label={t('Seleccionar todos los visibles')}
                      ref={(node) => {
                        if (node)
                          node.indeterminate =
                            selected.length > 0 &&
                            selected.length < visible.length
                      }}
                      checked={
                        !!visible.length && selected.length === visible.length
                      }
                      disabled={locked || !visible.length}
                      onChange={(e) =>
                        setExcluded(
                          e.target.checked
                            ? excluded.filter((i) => !matches(rows[i], filter))
                            : [
                                ...new Set([
                                  ...excluded,
                                  ...visible.map((v) => v.i),
                                ]),
                              ],
                        )
                      }
                    />
                    <span>{t('Paciente')}</span>
                    <span>{t('Fecha de cita')}</span>
                    <span>{t('Servicio y motivo')}</span>
                    <span>{t('Estado')}</span>
                  </div>
                  {!visible.length && (
                    <p className="empty">
                      {t('Ningún registro coincide.')}{' '}
                      <button onClick={() => changeFilter('Todos')}>
                        {t('Ver todos')}
                      </button>
                    </p>
                  )}
                  {visible.map(({ r, i }) => {
                    const changed = fields.filter(
                      (k) => r[k] !== original[i][k],
                    )
                    const corrected =
                      !!original[i].date &&
                      /corrijo|rectifico|corrección|correction|correct date/i.test(
                        evidence(text, original[i]),
                      )
                    return (
                      <article
                        key={i}
                        className={active === i ? 'current' : ''}
                        onClick={() => setActive(i)}
                      >
                        <div className="grid">
                          <input
                            type="checkbox"
                            disabled={locked}
                            aria-label={t('Seleccionar ') + (r.name || i + 1)}
                            checked={!excluded.includes(i)}
                            onChange={(e) =>
                              setExcluded(
                                e.target.checked
                                  ? excluded.filter((x) => x !== i)
                                  : [...excluded, i],
                              )
                            }
                          />
                          <button
                            className="patient"
                            aria-pressed={active === i}
                            onClick={() => setActive(i)}
                          >
                            {r.name || t('Sin nombre')}
                          </button>
                          <span className={!r.date ? 'missing' : ''}>
                            {formatDate(r.date, language)}
                            {corrected && !changed.includes('date') && (
                              <small>{t('Corregida')}</small>
                            )}
                          </span>
                          <div className="service">
                            {r.department || t('Sin servicio')}
                            <em>{r.reason || t('Sin motivo')}</em>
                          </div>
                          <Badge row={r} />
                          <button
                            disabled={locked}
                            className="edit"
                            aria-label={t('Editar ') + (r.name || i + 1)}
                            onClick={() => {
                              setEditing(i)
                              editor.current?.showModal()
                            }}
                          >
                            <Pencil />
                          </button>
                        </div>
                        {changed.length > 0 && (
                          <p className="changed">
                            {t('Editado ·')}{' '}
                            {changed.map((k) => t(labels[k])).join(', ')}
                          </p>
                        )}
                        {r.excerpt && (
                          <blockquote>
                            <Quote />
                            {active === i
                              ? evidence(text, original[i])
                              : r.excerpt}
                          </blockquote>
                        )}
                      </article>
                    )
                  })}
                  <footer className="actions">
                    <span aria-live="polite">
                      {selected.length}{' '}
                      {selected.length === 1
                        ? t('seleccionado')
                        : t('seleccionados')}{' '}
                      {pending > 0 && (
                        <span className="warning">
                          {' '}
                          · {pending}{' '}
                          {pending === 1 ? t('pendiente') : t('pendientes')}
                        </span>
                      )}
                    </span>
                    <button
                      className="primary"
                      disabled={
                        locked ||
                        !selected.length ||
                        selected.some((r) => !r.name)
                      }
                      onClick={() => confirmation.current?.showModal()}
                    >
                      <Check />
                      {t('Confirmar selección')}
                    </button>
                  </footer>
                  {selected.some((r) => !r.name) && (
                    <p role="alert">
                      {t('Completa los nombres o desmarca esas filas.')}
                    </p>
                  )}
                </>
              )}
            </section>
            <dialog
              onClose={(e) => e.currentTarget.querySelector('form')?.reset()}
              ref={editor}
              aria-labelledby="editTitle"
            >
              <form
                key={editing + JSON.stringify(rows[editing])}
                onSubmit={(e) => {
                  e.preventDefault()
                  const data = new FormData(e.currentTarget)
                  const next = { ...rows[editing] }
                  for (const key of fields)
                    next[key] = String(data.get(key)).trim() || null
                  update({
                    rows: rows.map((row, i) => (i === editing ? next : row)),
                    dirty: true,
                  })
                  setFilter('Todos')
                  setActive(editing)
                  editor.current?.close()
                }}
              >
                <h2 id="editTitle">{t('Editar registro')}</h2>
                {fields.map((key) => (
                  <label key={key}>
                    {t(labels[key])}
                    <input
                      name={key}
                      type={key === 'date' ? 'date' : 'text'}
                      max={key === 'date' ? '9999-12-31' : undefined}
                      maxLength={240}
                      defaultValue={rows[editing]?.[key] ?? ''}
                    />
                  </label>
                ))}
                <p>{t('Deja en blanco los datos pendientes de confirmar.')}</p>
                <footer>
                  <button
                    type="button"
                    onClick={() => {
                      editor.current?.close()
                      editor.current?.querySelector('form')?.reset()
                    }}
                  >
                    {t('Cancelar')}
                  </button>
                  <button className="primary">{t('Aplicar cambios')}</button>
                </footer>
              </form>
            </dialog>
            <dialog ref={confirmation} aria-labelledby="saveTitle">
              <h2 id="saveTitle">
                <Database />
                {t('Confirmar registros (')}
                {selected.length})
              </h2>
              <p>
                {t(
                  'Se guardarán en este navegador. Solo se admiten datos ficticios.',
                )}
              </p>
              {selected
                .filter((r) => !complete(r))
                .map((r, i) => (
                  <p key={i} className="warning">
                    {r.name} {t('· Pendiente:')}{' '}
                    {fields
                      .filter((k) => !r[k])
                      .map((k) => t(labels[k]))
                      .join(', ')}
                  </p>
                ))}
              {error && <p role="alert">{t(error)}</p>}
              <footer>
                <button onClick={() => confirmation.current?.close()}>
                  {t('Volver')}
                </button>
                <button className="primary" onClick={save}>
                  {t('Confirmar y guardar')}
                </button>
              </footer>
            </dialog>
          </div>
        ) : page === 1 ? (
          records ? (
            <Records rows={records} />
          ) : (
            <p role="alert">{t('No se pueden leer los registros locales.')}</p>
          )
        ) : page === 2 ? (
          <Evaluation ready={ready} />
        ) : (
          <About />
        )}
        <div className="privacy">
          <ShieldCheck />
          {t('Solo datos ficticios · Almacenamiento local')}
        </div>
      </main>
    </>
  )
}
export default App

import { Pencil, Quote } from 'lucide-react'
import { Badge } from '../../shared/ui/Badge'
import { useLanguage } from '../../shared/i18n/useLanguage'
import {
  complete,
  fields,
  formatDate,
  labels,
  type Patient,
} from '../../domain/admissions'
import { evidence } from './review'

export function ReviewRow({
  r,
  i,
  original,
  text,
  active,
  selected,
  locked,
  onActivate,
  onSelect,
  onEdit,
}: {
  r: Patient
  i: number
  original: Patient
  text: string
  active: boolean
  selected: boolean
  locked: boolean
  onActivate: () => void
  onSelect: (checked: boolean) => void
  onEdit: () => void
}) {
  const { t, language } = useLanguage()
  const changed = fields.filter((key) => r[key] !== original[key])
  const corrected =
    !!original.date &&
    /corrijo|rectifico|corrección|correction|correct date/i.test(
      evidence(text, original),
    )
  return (
    <article className={active ? 'current' : ''} onClick={onActivate}>
      <div className="grid">
        <input
          type="checkbox"
          disabled={locked}
          aria-label={t('Seleccionar ') + (r.name || i + 1)}
          checked={selected}
          onChange={(event) => onSelect(event.target.checked)}
        />
        <button className="patient" aria-pressed={active} onClick={onActivate}>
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
        <Badge ready={complete(r)} />
        <button
          disabled={locked}
          className="edit"
          aria-label={t('Editar ') + (r.name || i + 1)}
          onClick={onEdit}
        >
          <Pencil />
        </button>
      </div>
      {changed.length > 0 && (
        <p className="changed">
          {t('Editado ·')} {changed.map((k) => t(labels[k])).join(', ')}
        </p>
      )}
      {r.excerpt && (
        <blockquote>
          <Quote />
          {active ? evidence(text, original) : r.excerpt}
        </blockquote>
      )}
    </article>
  )
}

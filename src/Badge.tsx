import { useLanguage } from './useLanguage'
import { Clock3, CheckCircle2 } from 'lucide-react'
import { complete, type Patient } from './domain'
export function Badge({
  row,
  saved = false,
}: {
  row: Patient
  saved?: boolean
}) {
  const { t } = useLanguage()
  return complete(row) ? (
    <span className="badge">
      <CheckCircle2 />
      {saved ? t('Completo') : t('Listo')}
    </span>
  ) : (
    <span className="badge amber">
      <Clock3 />
      {t('Pendiente')}
    </span>
  )
}

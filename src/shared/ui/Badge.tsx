import { useLanguage } from '../i18n/useLanguage'
import { Clock3, CheckCircle2 } from 'lucide-react'
export function Badge({
  ready,
  saved = false,
}: {
  ready: boolean
  saved?: boolean
}) {
  const { t } = useLanguage()
  return ready ? (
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

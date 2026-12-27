import { Clock3, CheckCircle2 } from 'lucide-react'
import { complete, type Patient } from './domain'
export function Badge({
  row,
  saved = false,
}: {
  row: Patient
  saved?: boolean
}) {
  return complete(row) ? (
    <span className="badge">
      <CheckCircle2 />
      {saved ? 'Completo' : 'Listo'}
    </span>
  ) : (
    <span className="badge amber">
      <Clock3 />
      Pendiente
    </span>
  )
}

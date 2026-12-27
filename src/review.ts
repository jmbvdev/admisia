import { z } from 'zod'
import { complete, patient, type Patient, type Kind } from './domain'
import { samples, demo } from './samples'

export type Filter =
  | 'Todos'
  | 'Pendientes'
  | 'Completos'
  | 'Sin fecha'
  | 'Con fecha'
  | `Servicio: ${string}`
export function matches(row: Patient, filter: Filter) {
  switch (filter) {
    case 'Todos':
      return true
    case 'Pendientes':
      return !complete(row)
    case 'Completos':
      return complete(row)
    case 'Sin fecha':
      return !row.date
    case 'Con fecha':
      return !!row.date
    default:
      return filter === 'Servicio: ' + (row.department || 'Sin servicio')
  }
}
const draftSchema = z
  .object({
    rows: patient.array(),
    original: patient.array(),
    text: z.string(),
    mode: z.string(),
    excluded: z.number().array(),
    dirty: z.boolean(),
  })
  .refine((d) => d.rows.length === d.original.length)
const session = z.object({
  kind: z.enum(['audio', 'note', 'slip']),
  audio: draftSchema,
  note: draftSchema,
  slip: draftSchema,
})
export type Draft = z.infer<typeof draftSchema>
export const draftKey = 'admisia.drafts.1'
export function example(kind: Kind): Draft {
  const rows = demo(kind)
  return {
    rows,
    original: rows,
    text: samples[kind].text,
    mode: 'Demo',
    excluded: [],
    dirty: false,
  }
}
export function restore(): z.infer<typeof session> {
  try {
    return session.parse(JSON.parse(sessionStorage.getItem(draftKey) ?? 'null'))
  } catch {
    return {
      kind: 'audio',
      audio: example('audio'),
      note: example('note'),
      slip: example('slip'),
    }
  }
}
export function evidence(text: string, row: Patient) {
  const excerpt = row.excerpt
  if (!excerpt || !text.includes(excerpt)) return ''
  const start = text.indexOf(excerpt)
  const before = text.slice(0, start)
  const begin = Math.max(before.lastIndexOf('.'), before.lastIndexOf('\n')) + 1
  const end = text.indexOf('.', start + excerpt.length - 1)
  return text
    .slice(
      begin,
      end < 0 || end - start > 200 ? start + excerpt.length : end + 1,
    )
    .trim()
}

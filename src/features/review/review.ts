import type { Language } from '../../locale'
import { z } from 'zod'
import { complete, patient, type Patient, type Kind } from '../../domain'
import { sampleText, demo, kinds } from '../../samples'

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
export function example(kind: Kind, language: Language = 'es'): Draft {
  const rows = demo(kind, language)
  return {
    rows,
    original: rows,
    text: sampleText(kind, language),
    mode: 'Demo',
    excluded: [],
    dirty: false,
  }
}
export function localizeExamples(
  value: z.infer<typeof session>,
  language: Language,
) {
  const next = { ...value }
  for (const kind of kinds) {
    const draft = value[kind]
    // Never replace edits, explicit selections, partial saves or live input.
    if (
      draft.mode !== 'Demo' ||
      draft.dirty ||
      draft.excluded.length ||
      draft.text === sampleText(kind, language)
    )
      continue
    const replacement = example(kind, language)
    if (draft.rows.length === replacement.rows.length) next[kind] = replacement
  }
  return next
}
export function restore(language: Language = 'es'): z.infer<typeof session> {
  try {
    return localizeExamples(
      session.parse(JSON.parse(sessionStorage.getItem(draftKey) ?? 'null')),
      language,
    )
  } catch {
    return {
      kind: 'audio',
      audio: example('audio', language),
      note: example('note', language),
      slip: example('slip', language),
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

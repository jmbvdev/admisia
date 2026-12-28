import { recordSchema, type Patient } from '../domain/admissions'

const recordsKey = 'admisia.v1'
const draftKey = 'admisia.drafts.1'

export function readRecords() {
  try {
    return recordSchema
      .array()
      .parse(JSON.parse(localStorage.getItem(recordsKey) ?? '[]'))
  } catch {
    return null
  }
}

export function appendRecords(rows: Patient[]) {
  const latest = readRecords()
  if (!latest) return null
  const next = [
    ...latest,
    ...rows.map((row) =>
      recordSchema.parse({ ...row, id: crypto.randomUUID() }),
    ),
  ]
  localStorage.setItem(recordsKey, JSON.stringify(next))
  return next
}

export function readDraft() {
  return JSON.parse(sessionStorage.getItem(draftKey) ?? 'null') as unknown
}

export function writeDraft(value: unknown) {
  sessionStorage.setItem(draftKey, JSON.stringify(value))
}

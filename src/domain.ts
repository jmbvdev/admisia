import { translate, type Language } from './locale'
import { z } from 'zod'

const field = z.string().trim().min(1).max(240).nullable()
export const patient = z.strictObject({
  name: field,
  date: z.iso.date().nullable(),
  department: field,
  reason: field,
  excerpt: field,
})
export type Patient = z.infer<typeof patient>
export type Kind = 'audio' | 'slip' | 'note'
export type Source = {
  language?: Language
  kind: Kind
  text: string
  file?: File
  signal?: AbortSignal
  onStage?: (stage: string) => void
}
export interface Extractor {
  extract(source: Source): Promise<{ rows: Patient[]; text: string }>
}
export const fields = ['name', 'date', 'department', 'reason'] as const
export const labels = {
  name: 'Paciente',
  date: 'Fecha de cita',
  department: 'Servicio',
  reason: 'Motivo',
}
// Extraction and evidence checks must accept the same spoken date forms.
export function spanishDatePattern(day: string, month: string, year: string) {
  return day + '\\s+de\\s+' + month + '\\s+(?:del?\\s+)?' + year
}

function supportedDate(date: string, text: string, language: Language) {
  const [year, month, day] = date.split('-')
  const monthName = new Intl.DateTimeFormat(
    language === 'es' ? 'es-ES' : 'en-GB',
    {
      month: 'long',
      timeZone: 'UTC',
    },
  ).format(new Date(date))
  const numeric = '0?' + Number(day) + '[/-]0?' + Number(month) + '[/-]' + year
  const d = '0?' + Number(day)
  const ordinal = d + '(?:st|nd|rd|th)?'
  const written =
    language === 'en'
      ? [
          monthName + ' +' + ordinal + ',? +' + year,
          ordinal + ' +(of +)?' + monthName + ',? +' + year,
          ...(Number(day) > 12
            ? ['0?' + Number(month) + '[/-]' + d + '[/-]' + year]
            : []),
        ].join('|')
      : spanishDatePattern(d, monthName, year)
  const unambiguous = language === 'es' || Number(day) > 12 || month === day
  return new RegExp(
    '(?:^|[^0-9])(?:' +
      [date, ...(unambiguous ? [numeric] : []), written].join('|') +
      ')(?![0-9])',
    'i',
  ).test(text)
}
export function validate(
  data: unknown,
  text: string,
  language: Language = 'es',
) {
  const rows = z.array(patient).min(1).max(50).parse(data)
  for (const row of rows) {
    if (row.date && !supportedDate(row.date, text, language)) row.date = null
    if (row.excerpt && !text.includes(row.excerpt))
      throw Error('Unsupported excerpt')
    if (row.name && !text.includes(row.name)) throw Error('Unsupported name')
  }
  return rows
}
export const storageKey = 'admisia.v1'
export const recordSchema = patient.extend({
  name: z.string().trim().min(1),
  id: z.string(),
})
export type Saved = z.infer<typeof recordSchema>
export const complete = (row: Patient) => fields.every((key) => !!row[key])
export const status = (row: Patient) =>
  complete(row) ? 'Completo' : 'Pendiente'
export const formatDate = (date: string | null, language: Language = 'es') =>
  date
    ? new Intl.DateTimeFormat(language === 'es' ? 'es-ES' : 'en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(date))
    : translate(language, 'Sin fecha')
export function selectRows(
  rows: Saved[],
  query: string,
  service: string,
  state: string,
  ascending: boolean,
) {
  return rows
    .filter(
      (r) =>
        r.name.toLowerCase().includes(query.trim().toLowerCase()) &&
        (!service || service === r.department) &&
        (!state || status(r) === state),
    )
    .sort((a, b) =>
      a.date && b.date
        ? a.date.localeCompare(b.date) * (ascending ? 1 : -1)
        : Number(!a.date) - Number(!b.date),
    )
}
export function csv(rows: Patient[], language: Language = 'es') {
  const quote = (s: string) =>
    '"' +
    (/^[\t\r\n]|^\s*[=+@-]/.test(s) ? "'" : '') +
    s.replaceAll('"', '""') +
    '"'
  return (
    '\uFEFF' +
    [
      [...fields.map((k) => labels[k]), 'Estado'].map((label) =>
        translate(language, label),
      ),
      ...rows.map((r) => [
        ...fields.map((k) => r[k] ?? ''),
        translate(language, status(r)),
      ]),
    ]
      .map((row) => row.map(quote).join(','))
      .join('\r\n')
  )
}
export function evaluate(expected: Patient[], actual: Patient[]) {
  let exact = 0,
    pending = 0,
    unknown = 0
  expected.forEach((row, i) =>
    fields.forEach((k) => {
      if (row[k] === null) {
        unknown++
        if (actual[i]?.[k] === null) pending++
      } else if (row[k] === actual[i]?.[k]) exact++
    }),
  )
  return {
    exact,
    total: Math.max(expected.length, actual.length) * 4 - unknown,
    pending,
    unknown,
  }
}

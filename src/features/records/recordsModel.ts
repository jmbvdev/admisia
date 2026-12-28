import { translate, type Language } from '../../shared/i18n/locale'
import { fields, labels, status, type Saved, type Patient } from '../../domain/admissions'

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

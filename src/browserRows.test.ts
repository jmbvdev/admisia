import { test, expect } from 'vitest'
import { browserRows } from './browserRows'
import { sampleText, reference } from './samples'
import { evaluate } from './domain'

test.each(['es', 'en'] as const)(
  'extracts %s fields from the literal source without reading the fixture output',
  (language) => {
    for (const kind of ['audio', 'slip'] as const) {
      const text = sampleText(kind, language)
      const rows = browserRows(text, kind, language)
      const score = evaluate(reference(kind, language), rows)
      expect(score.exact).toBe(score.total)
      expect(score.pending).toBe(score.unknown)
      for (const row of rows) expect(text).toContain(row.excerpt)
    }
  },
)

test('reads labelled printed slips without inventing a missing reason', () => {
  const text = 'Paciente: Eva Flores\nServicio: Radiología\nFecha: 23/09/2027'
  expect(browserRows(text, 'slip', 'es')[0]).toMatchObject({
    name: 'Eva Flores',
    department: 'Radiología',
    date: '2027-09-23',
    reason: null,
  })
})

test('keeps an ambiguous date pending and separates explicit labels', () => {
  const text =
    'Patient: Alex Green\nDepartment: Audiology\nDate: 08/09/2027\nReason: Hearing test'
  expect(browserRows(text, 'slip', 'en')[0]).toMatchObject({
    name: 'Alex Green',
    department: 'Audiology',
    date: null,
    reason: 'Hearing test',
  })
})

test('applies only the matching correction and flags unlikely transcript years', () => {
  const text =
    'Eva Flores, para Neurología el 11 de junio de 2027 por control. Raúl Cano, para Radiología el 15 de mayo de 1226. Corrijo la cita de Eva Flores. Es el 12 de junio de 2027.'
  const rows = browserRows(text, 'audio', 'es')
  expect(rows.map((r) => r.date)).toEqual(['2027-06-12', null])
  expect(rows[0].excerpt).toContain('12 de junio')
})

test('leaves unreadable and conflicting data pending', () => {
  expect(browserRows('???', 'slip', 'es')[0]).toEqual({
    name: null,
    department: null,
    reason: null,
    date: null,
    excerpt: null,
  })
  expect(
    browserRows(
      'John Smith, Cardiology on June 17, 2027 or June 18, 2027.',
      'audio',
      'en',
    )[0].date,
  ).toBeNull()
})

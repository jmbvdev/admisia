import { test, expect } from 'vitest'
import { browserRows } from './browserRows'
import { readIdentityDocument } from './identityDocument'
import { sampleText, reference } from '../../../fixtures/samples'
import { evaluate } from '../../../domain/scoring'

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

test('preserves a given name and evidence when speech corrupts the rest', () => {
  const text = 'David tiene una cita el 12 de frero el 206 para otro motología'
  expect(browserRows(text, 'audio', 'es')).toEqual([
    {
      name: 'David',
      date: null,
      department: null,
      reason: null,
      excerpt: text,
    },
  ])
})

test('keeps an unclear specialty and an interrupted date out of the reason', () => {
  const text =
    'Daniel tiene una cita del sábado por la motología, perdón, el viernes a las viernes 16 de 2016'
  expect(browserRows(text, 'audio', 'es')).toEqual([
    {
      name: 'Daniel',
      date: null,
      department: null,
      reason: null,
      excerpt: text,
    },
  ])
})

test('keeps a clear reason separate from a spoken correction', () => {
  const text =
    'Eva Flores tiene una cita para Neurología por control, perdón, el viernes 16 de 2027.'
  expect(browserRows(text, 'audio', 'es')[0]).toMatchObject({
    name: 'Eva Flores',
    date: null,
    department: 'Neurología',
    reason: 'Control',
  })
})

test('reads the stated year even for a past appointment without a reason', () => {
  const text =
    'David tiene una cita el 26 de febrero del 2016 para traumatología'
  expect(browserRows(text, 'audio', 'es')).toEqual([
    {
      name: 'David',
      date: '2016-02-26',
      department: 'Traumatología',
      reason: null,
      excerpt: text,
    },
  ])
})

test.each(['de 2026', 'del 2026', '2026'])(
  'reads an explicit appointment in conversational Spanish with %s',
  (year) => {
    const text = `David tiene cita el 12 de febrero ${year} para Traumatología por control.`
    expect(browserRows(text, 'audio', 'es')[0]).toMatchObject({
      name: 'David',
      date: '2026-02-12',
      department: 'Traumatología',
      reason: 'Control',
    })
  },
)

test('keeps names separate from appointment phrases in both languages', () => {
  const text =
    'Ana López tiene una cita el 12 de febrero del 206. David tiene una cita el 31 de febrero de 2026.'
  expect(
    browserRows(text, 'audio', 'es').map(({ name, date }) => [name, date]),
  ).toEqual([
    ['Ana López', null],
    ['David', null],
  ])
  expect(
    browserRows(
      'David has an appointment on February 12, 2026.',
      'audio',
      'en',
    )[0],
  ).toMatchObject({ name: 'David', date: '2026-02-12' })
})

test.each([
  'Tiene una cita',
  'El paciente tiene cita',
  'Mañana tiene una cita',
])('does not infer a name from "%s"', (prefix) => {
  const text = prefix + ' el 12 de febrero del 2026'
  expect(browserRows(text, 'audio', 'es')[0]).toMatchObject({
    name: null,
    date: '2026-02-12',
  })
})

test('reads labelled printed slips without inventing a missing reason', () => {
  const text = 'Paciente: Eva Flores\nServicio: Radiología\nFecha: 23/09/2027'
  expect(browserRows(text, 'slip', 'es')[0]).toMatchObject({
    name: 'Eva Flores',
    department: 'Radiología',
    date: '2027-09-23',
    reason: null,
  })
})

test('reads labelled identity names without using document dates for appointments', () => {
  const text =
    'DNI 00000000 T\nAPELLIDOS / COGNOMS PRUEBA FICTICIA\nNOMBRE / NOM ADA MARÍA\nEMISIÓN 17/06/2023'
  expect(readIdentityDocument(text)).toEqual({
    name: 'ADA MARÍA PRUEBA FICTICIA',
    number: '00000000T',
  })
  expect(browserRows(text, 'slip', 'es')).toEqual([
    {
      name: 'ADA MARÍA PRUEBA FICTICIA',
      date: null,
      department: null,
      reason: null,
      excerpt: null,
    },
  ])
})

test('does not turn a clipped document number into an identifier', () => {
  const text = '000000000 = NOM Z ADA MARÍA = EMISIÓN 17 06 2023 17 06 2028'
  expect(readIdentityDocument(text)).toEqual({ name: null, number: null })
  expect(browserRows(text, 'slip', 'es')[0]).toMatchObject({
    name: null,
    date: null,
    excerpt: null,
  })
})

test('does not infer an appointment date when the identity name labels are cut off', () => {
  const text = 'DNI 00000000 T\nEMISIÓN 17/06/2023'
  expect(browserRows(text, 'slip', 'es')[0]).toMatchObject({
    name: null,
    date: null,
    excerpt: null,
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

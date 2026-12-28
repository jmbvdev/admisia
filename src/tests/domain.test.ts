import { test, expect } from 'vitest'
import {
  formatDate,
  validate,
  recordSchema,
} from '../domain/admissions'
import { csv, selectRows } from '../features/records/recordsModel'
import { evaluate } from '../domain/scoring'
import { demo, reference, samples } from '../fixtures/samples'
import { localNotes } from '../features/capture/extraction/localNotes'
const rows = demo('audio').map((r, i) =>
  recordSchema.parse({ ...r, id: String(i) }),
)
test('uses the corrected appointment and keeps unknown last in both directions', () => {
  expect(rows[0].date).toBe('2026-05-15')
  expect(selectRows(rows, '', '', '', true).map((r) => r.id)).toEqual([
    '2',
    '0',
    '1',
  ])
  expect(selectRows(rows, '', '', '', false).map((r) => r.id)).toEqual([
    '0',
    '2',
    '1',
  ])
})
test('combines filters and exports only visible records', () => {
  const visible = selectRows(rows, 'jAV', 'Traumatología', 'Pendiente', true)
  expect(visible).toEqual([rows[1]])
  expect(csv(visible).split('\r\n').slice(1)).toEqual([
    '"Javier López","","Traumatología","Dolor de rodilla","Pendiente"',
  ])
  expect(selectRows(rows, 'jAV', 'Traumatología', 'Completo', true)).toEqual([])
})
test('escapes spreadsheet formulas, commas and quotes', () => {
  expect(csv([{ ...rows[0], name: '=1', reason: 'a,"b"' }])).toContain(
    `"'=1","2026-05-15","Cardiología","a,""b"""`,
  )
})
test('rejects invalid output and unsupported evidence', () => {
  for (const patch of [
    { date: '2026-02-31' },
    { excerpt: 'invented' },
    { name: 'Eva Sol' },
    { extra: 1 },
  ]) {
    expect(() =>
      validate([{ ...demo('audio')[0], ...patch }], samples.audio.text),
    ).toThrow()
  }
  expect(() => validate([], '')).toThrow()
})
test('keeps extracted data separate from edits and penalizes guessing', () => {
  const actual = demo('audio')
  actual[1].date = '2026-05-16'
  actual[0].name = 'Edit'
  expect(evaluate(reference('audio'), actual)).toEqual({
    exact: 10,
    total: 11,
    pending: 0,
    unknown: 1,
  })
  expect(demo('audio')[1].date).toBeNull()
})
test('supports local structured notes and rejects malformed input', async () => {
  expect(
    (
      await localNotes.extract({
        kind: 'note',
        text: 'Eva Sol | | Pediatría | Control',
      })
    ).rows[0].date,
  ).toBeNull()
  await expect(
    localNotes.extract({ kind: 'note', text: 'No structured fields' }),
  ).rejects.toThrow()
})

test('extracts an explicit appointment from a free-form administrative note', async () => {
  const text =
    'Registrar a Ada Prueba en Neurología el 11 de junio de 2027 por seguimiento.'
  const result = await localNotes.extract({ kind: 'note', text })
  expect(result.rows).toHaveLength(1)
  expect(result.rows[0]).toMatchObject({
    name: 'Ada Prueba',
    date: '2027-06-11',
    department: 'Neurología',
    reason: 'Seguimiento',
  })
})
test('leaves a valid but unsupported date pending', () => {
  const row = { ...demo('audio')[1], date: '2026-07-14' }
  expect(validate([row], samples.audio.text)[0].date).toBeNull()
  expect(demo('slip')[0].date).toBe('2026-05-21')
  expect(demo('note')[0].date).toBe('2026-06-11')
})

test('localizes dates and export metadata without changing patient data', () => {
  const filtered = selectRows(rows, '', '', 'Pendiente', true)
  expect(csv(filtered, 'en').trim().split('\r\n')).toEqual([
    '"Patient","Appointment date","Department","Reason","Status"',
    '"Javier López","","Traumatología","Dolor de rodilla","Pending"',
  ])
  expect(formatDate(null)).toBe('Sin fecha')
  expect(formatDate(null, 'en')).toBe('No date')
  expect(formatDate('2026-05-15', 'en')).toBe('15 May 2026')
  expect(csv(rows, 'en')).toContain('"Complete"')
  expect(csv(rows)).toContain('"Completo"')
})

test('neutralizes spreadsheet formulas after leading whitespace and control characters', () => {
  const row = { ...rows[0], reason: '  =1+1', department: '\tExample' }
  const exported = csv([row])
  expect(exported).toContain('"\'  =1+1"')
  expect(exported).toContain('"\'\tExample"')
  expect(row.reason).toBe('  =1+1')
})

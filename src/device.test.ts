import { test, expect } from 'vitest'
import { normalize } from './device'
import { evaluate } from './domain'
import { reference } from './samples'

test('normalizes numeric Spanish dates and keeps only source-backed evidence', () => {
  const result = normalize({
    text: 'Elena Soto · 21/05/2026\nOftalmología · Control de visión',
    rows: [
      {
        name: 'Elena Soto',
        date: '21/05/2026',
        department: 'oftalmología',
        reason: 'control de visión',
      },
    ],
  })
  expect(evaluate(reference('slip'), result.rows).exact).toBe(4)
  expect(result.rows[0].excerpt).toBe('Elena Soto · 21/05/2026')
})
test('keeps unsupported names and dates pending', () => {
  const result = normalize({
    text: 'Sin datos',
    rows: [
      { name: 'Ana Vidal', date: '2026-04-04', department: null, reason: null },
    ],
  })
  expect(result.rows[0]).toMatchObject({
    name: null,
    date: null,
    excerpt: null,
  })
})
test('rejects invalid local output', () => {
  expect(() => normalize({ text: 'Cita', rows: [] })).toThrow()
  expect(() => normalize({ text: 'Cita', rows: [{ name: 'Cita' }] })).toThrow()
})

import { afterEach, expect, test, vi } from 'vitest'
import { example, restore, matches, evidence, type Filter } from './review'
import { normalize } from '../capture/extraction/device'
import { samples } from '../../fixtures/samples'

afterEach(() => vi.unstubAllGlobals())
test.each<[Filter, number]>([
  ['Todos', 3],
  ['Pendientes', 1],
  ['Completos', 2],
  ['Con fecha', 2],
  ['Sin fecha', 1],
  ['Servicio: Cardiología', 1],
])('filters review rows by %s', (filter, count) => {
  expect(example('audio').rows.filter((r) => matches(r, filter))).toHaveLength(
    count,
  )
})
test('links the corrected appointment to the full correction only', () => {
  const { text, rows } = example('audio')
  expect(evidence(text, rows[0])).toBe(
    'Perdón, corrijo la cita de Marta Ruiz. Es el 15 de mayo de 2026, no el 18.',
  )
  expect(evidence(text, { ...rows[1], excerpt: 'Unknown' })).toBe('')
})
test('keeps extracted evidence within the relevant passage', () => {
  const { rows } = normalize({
    text: samples.audio.text.replaceAll('\n', ' '),
    rows: example('audio').rows,
  })
  expect(rows[1].excerpt).not.toContain('Lucía')
  expect(rows[0].excerpt).toContain('15 de mayo')
})
test('restores a reviewed draft without mutating the source or other inputs', () => {
  const session = restore()
  session.audio.rows = [
    { ...session.audio.rows[0], name: 'Nombre editado' },
    ...session.audio.rows.slice(1),
  ]
  session.audio.dirty = true
  vi.stubGlobal('sessionStorage', { getItem: () => JSON.stringify(session) })
  const loaded = restore()
  expect(loaded.audio.rows[0].name).toBe('Nombre editado')
  expect(loaded.audio.original[0].name).toBe('Marta Ruiz')
  expect(loaded.note).toEqual(example('note'))
})
test('ignores malformed drafts', () => {
  vi.stubGlobal('sessionStorage', { getItem: () => '{}' })
  expect(restore().audio).toEqual(example('audio'))
})

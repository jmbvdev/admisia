import { afterEach, expect, test, vi } from 'vitest'
import { demo, kinds, reference, sampleText, samplePath } from '../fixtures/samples'
import { validate } from '../domain/admissions'
import { evaluate } from '../domain/scoring'
import { normalize, device } from '../features/capture/extraction/device'
import { transcribeSegment } from '../features/capture/audio/dictation'
import { example, localizeExamples, restore } from '../features/review/review'

afterEach(() => vi.unstubAllGlobals())

test.each(['es', 'en'] as const)(
  'checks independent %s references and verbatim excerpts',
  (language) => {
    for (const kind of kinds) {
      const rows = demo(kind, language)
      const result = evaluate(reference(kind, language), rows)
      expect(result.exact).toBe(result.total)
      expect(result.pending).toBe(result.unknown)
      for (const row of rows)
        expect(sampleText(kind, language)).toContain(row.excerpt)
    }
    expect(demo('audio', language).map((row) => row.date)).toEqual([
      '2026-05-15',
      null,
      '2026-05-12',
    ])
  },
)

test('switches untouched examples but preserves manual work and partial saves', () => {
  const value = restore()
  value.note.dirty = true
  value.note.rows[0] = { ...value.note.rows[0], name: 'Edited' }
  value.audio.rows = value.audio.rows.slice(1)
  value.audio.original = value.audio.original.slice(1)
  const en = localizeExamples(value, 'en')
  expect(en.note).toBe(value.note)
  expect(en.audio).toBe(value.audio)
  expect(en.slip).toEqual(example('slip', 'en'))
  expect(localizeExamples(en, 'es').slip).toEqual(value.slip)
  expect(samplePath('audio', 'en')).toBe('dictation.wav')
  expect(samplePath('slip', 'es')).toBe('papeleta.png')
})

test('supports dates in English without guessing ambiguous numeric dates', () => {
  const patient = { ...demo('audio', 'en')[2], excerpt: null }
  const getDate = (date: string) =>
    validate([patient], 'Emily Brown ' + date, 'en')[0].date
  expect(getDate('May 12th, 2026')).toBe('2026-05-12')
  expect(getDate('12 May 2026')).toBe('2026-05-12')
  expect(getDate('May 12')).toBeNull()
  expect(getDate('05/12/2026')).toBeNull()
  expect(getDate('12/05/2026')).toBeNull()
  expect(getDate('2026-05-12')).toBe('2026-05-12')
})

test('keeps the corrected date with the English source evidence', () => {
  const rows = reference('audio', 'en').map(
    ({ name, date, department, reason }) => ({
      name,
      date,
      department,
      reason,
    }),
  )
  const result = normalize({ text: sampleText('audio', 'en'), rows }, 'en')
  expect(result.rows[0].excerpt).toContain('The correct date is May 15')
  expect(result.rows[0].date).toBe('2026-05-15')
  expect(result.rows[1].date).toBeNull()
})

test.each(['en', 'es'] as const)(
  'passes %s through live speech and local extraction',
  async (language) => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ text: 'ok' }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            result: {
              text: sampleText('note', language),
              rows: reference('note', language),
            },
          }) + '\n',
        ),
      )
    vi.stubGlobal('fetch', request)
    await transcribeSegment(
      new Float32Array(1600),
      new AbortController().signal,
      language,
    )
    await device.extract({
      kind: 'note',
      language,
      text: sampleText('note', language),
    })
    expect(request).toHaveBeenCalledTimes(2)
    for (const [, init] of request.mock.calls)
      expect(init.headers['X-Admisia-Language']).toBe(language)
  },
)
test('keeps the original casing in evidence when the correction changes case', () => {
  const text =
    'Alice Smith, May 18, 2026. Correction for alice smith the correct date is may 15 2026'
  const result = normalize({ text, rows: [reference('audio', 'en')[0]] }, 'en')
  expect(result.rows[0].excerpt).toBe(
    'alice smith the correct date is may 15 2026',
  )
  expect(result.rows[0].date).toBe('2026-05-15')
})

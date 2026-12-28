import { afterEach, test, expect, vi } from 'vitest'
import { device, normalize } from './device'
import { png } from './png'
import { evaluate } from '../../../domain/scoring'
import { reference } from '../../../fixtures/samples'

afterEach(() => vi.unstubAllGlobals())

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

test('reads split NDJSON frames, then cancels the unused stream', async () => {
  const cancel = vi.fn()
  const text = 'Eva Sol · Control'
  const result = JSON.stringify({
    result: {
      text,
      rows: [
        { name: 'Eva Sol', date: null, department: null, reason: 'Control' },
      ],
    },
  })
  const body = new ReadableStream({
    start(controller) {
      const encode = (value: string) => new TextEncoder().encode(value)
      controller.enqueue(encode('{"stage":"ex'))
      controller.enqueue(encode('tract"}\n' + result + '\n'))
    },
    cancel,
  })
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body)),
  )
  const onStage = vi.fn()
  await expect(
    device.extract({ kind: 'note', text, onStage }),
  ).resolves.toMatchObject({
    text,
    rows: [{ name: 'Eva Sol' }],
  })
  expect(onStage.mock.calls).toEqual([['extract'], ['validate']])
  await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce())
})

test('propagates numeric errors emitted by the local engine', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{"error":422}\n')),
  )
  await expect(
    device.extract({ kind: 'note', text: 'Fixture' }),
  ).rejects.toThrow('422')
})

test('releases decoded image resources when the canvas is unavailable', async () => {
  const close = vi.fn()
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width: 1, height: 9000, close })),
  )
  const canvas = { width: 0, height: 0, getContext: () => null }
  vi.stubGlobal('document', { createElement: () => canvas })
  await expect(png(new File(['fixture'], 'fictional.png'))).rejects.toThrow(
    'image',
  )
  expect(canvas.width).toBe(1)
  expect(close).toHaveBeenCalledOnce()
})

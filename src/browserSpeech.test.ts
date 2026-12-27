import { afterEach, expect, test, vi } from 'vitest'
import { speechEngine } from './browserSpeech'

class TestWorker {
  static current: TestWorker
  postMessage = vi.fn()
  terminate = vi.fn()
  onmessage?: (event: {
    data: {
      text?: string
      stage?: string
      error?: boolean
      partial?: string
      ready?: boolean
    }
  }) => void
  constructor() {
    TestWorker.current = this
  }
}

function setup(isolated = true) {
  vi.stubGlobal('Worker', TestWorker)
  vi.stubGlobal('crossOriginIsolated', isolated)
  const controller = new AbortController()
  const engine = speechEngine('en', controller.signal)
  return { engine, controller, worker: TestWorker.current }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('prioritizes the entire recording over queued previews and never appends provisional words', async () => {
  const { engine, worker } = setup()
  const preview = engine.preview(new Float32Array([1]))
  await Promise.resolve()
  const interrupt = worker.postMessage.mock.calls[0][0].interrupt
  expect(Atomics.load(interrupt, 0)).toBe(0)
  const stale = expect(engine.preview(new Float32Array([2]))).rejects.toThrow()
  const full = new Float32Array([1, 2, 3])
  const final = engine.final(full)
  expect(Atomics.load(interrupt, 0)).toBe(1)
  worker.onmessage?.({ data: { text: 'temporary' } })
  expect(await preview).toBe('temporary')
  await stale
  await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(2))
  expect(worker.postMessage.mock.calls[1][0]).toEqual({
    language: 'en',
    audio: full,
    interrupt: undefined,
  })
  worker.onmessage?.({ data: { text: 'complete recording' } })
  expect(await final).toBe('complete recording')
  engine.close()
  expect(worker.terminate).toHaveBeenCalledOnce()
})

test('keeps speech available without shared memory', async () => {
  const { engine, worker } = setup(false)
  const result = engine.preview(new Float32Array([1]))
  await Promise.resolve()
  expect(worker.postMessage.mock.calls[0][0].interrupt).toBeUndefined()
  worker.onmessage?.({ data: { text: 'preview' } })
  expect(await result).toBe('preview')
  engine.close()
})

test('cancellation releases the worker and rejects unfinished speech', async () => {
  const { controller, worker, engine } = setup()
  const result = engine.preview(new Float32Array([1]))
  await Promise.resolve()
  controller.abort()
  await expect(result).rejects.toThrow()
  engine.close()
  expect(worker.terminate).toHaveBeenCalledOnce()
})

test('preparation and word updates are isolated from the final decoding', async () => {
  const { engine, worker } = setup()
  const warm = engine.prepare()
  await Promise.resolve()
  expect(worker.postMessage.mock.calls[0][0].prepare).toBe(true)
  worker.onmessage?.({ data: { ready: true } })
  await warm
  const update = vi.fn()
  const result = engine.preview(new Float32Array([1]), update)
  await Promise.resolve()
  worker.onmessage?.({ data: { partial: 'Good' } })
  expect(update).toHaveBeenCalledWith('Good')
  const final = engine.final(new Float32Array([1, 2]))
  worker.onmessage?.({ data: { partial: 'not displayed' } })
  expect(update).toHaveBeenCalledOnce()
  worker.onmessage?.({ data: { text: 'partial sentence' } })
  await result
  await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(3))
  expect(worker.postMessage.mock.calls[2][0].preview).toBeUndefined()
  worker.onmessage?.({ data: { text: 'final sentence' } })
  expect(await final).toBe('final sentence')
  engine.close()
})

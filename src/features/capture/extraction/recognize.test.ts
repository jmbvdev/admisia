import { afterEach, expect, test, vi } from 'vitest'
import { recognize } from './recognize'
import { deferred } from '../../../tests/deferred'

const createWorker = vi.hoisted(() => vi.fn())
vi.mock('tesseract.js', () => ({ createWorker, OEM: { LSTM_ONLY: 1 } }))
vi.mock('./png', () => ({ png: vi.fn(async () => new Blob(['fixture'])) }))

afterEach(() => {
  createWorker.mockReset()
  vi.unstubAllGlobals()
})

test('releases an OCR worker that finishes starting after cancellation', async () => {
  vi.stubGlobal('location', { origin: 'http://localhost' })
  const worker = { recognize: vi.fn(), terminate: vi.fn() }
  const ready = deferred<typeof worker>()
  createWorker.mockReturnValue(ready.promise)
  const controller = new AbortController()
  const result = recognize(
    new File(['fixture'], 'fictional.png'),
    'slip',
    'es',
    controller.signal,
    vi.fn(),
  )
  const cancelled = expect(result).rejects.toMatchObject({
    name: 'AbortError',
  })
  await vi.waitFor(() => expect(createWorker).toHaveBeenCalledOnce())
  controller.abort()
  await cancelled
  ready.resolve(worker)
  await vi.waitFor(() => expect(worker.terminate).toHaveBeenCalledOnce())
  expect(worker.recognize).not.toHaveBeenCalled()
})

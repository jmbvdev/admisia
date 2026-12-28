import { afterEach, expect, test, vi } from 'vitest'
import { canPreloadSpeech, scheduleSpeech } from './speechIdle'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function setup() {
  vi.useFakeTimers()
  const idle = vi.fn<(timeout?: number) => void>()
  let queued: (() => void) | undefined
  const win = Object.assign(new EventTarget(), {
    setTimeout,
    clearTimeout,
    requestIdleCallback: (fn: () => void, options?: IdleRequestOptions) => {
      queued = fn
      idle(options?.timeout)
      return 1
    },
    cancelIdleCallback: () => {
      queued = undefined
    },
  })
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  const fonts = { resolve, promise }
  const doc = Object.assign(new EventTarget(), {
    fonts: { ready: fonts.promise },
    hidden: false,
    readyState: 'loading',
  })
  const start = vi.fn(),
    defer = vi.fn()
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', doc)
  vi.stubGlobal('navigator', { onLine: true })
  const cancel = scheduleSpeech(start, defer)
  return { start, defer, cancel, win, doc, fonts, idle, run: () => queued?.() }
}

test('waits for load, fonts and a browser idle period before starting once', async () => {
  const { win, fonts, idle, start, run } = setup()
  await vi.advanceTimersByTimeAsync(5000)
  expect(idle).not.toHaveBeenCalled()
  win.dispatchEvent(new Event('load'))
  await vi.advanceTimersByTimeAsync(5000)
  expect(idle).not.toHaveBeenCalled()
  fonts.resolve()
  await vi.advanceTimersByTimeAsync(1200)
  expect(idle).toHaveBeenCalledOnce()
  expect(idle).toHaveBeenCalledWith(2000)
  expect(start).not.toHaveBeenCalled()
  run()
  run()
  expect(start).toHaveBeenCalledOnce()
})

test('waits for a visible tab and cancels pending work on navigation', async () => {
  const { win, doc, fonts, idle, start, cancel, run } = setup()
  doc.hidden = true
  fonts.resolve()
  win.dispatchEvent(new Event('load'))
  await vi.advanceTimersByTimeAsync(2000)
  expect(idle).not.toHaveBeenCalled()
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(1200)
  expect(idle).toHaveBeenCalledOnce()
  cancel()
  run()
  expect(start).not.toHaveBeenCalled()
})

test('respects network restrictions when idle time arrives', async () => {
  const { win, fonts, start, defer, run } = setup()
  fonts.resolve()
  win.dispatchEvent(new Event('load'))
  await vi.advanceTimersByTimeAsync(1200)
  vi.stubGlobal('navigator', { onLine: true, connection: { saveData: true } })
  run()
  expect(start).not.toHaveBeenCalled()
  expect(defer).toHaveBeenCalledOnce()
  expect(canPreloadSpeech({ effectiveType: '3g' })).toBe(false)
  expect(canPreloadSpeech({ type: 'cellular' })).toBe(false)
  expect(canPreloadSpeech({ effectiveType: '4g', type: 'wifi' })).toBe(true)
})

test('falls back to a delayed start when requestIdleCallback is unavailable', async () => {
  const { win, fonts, start } = setup()
  Object.assign(win, { requestIdleCallback: undefined })
  fonts.resolve()
  win.dispatchEvent(new Event('load'))
  await vi.advanceTimersByTimeAsync(1199)
  expect(start).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(start).toHaveBeenCalledOnce()
})

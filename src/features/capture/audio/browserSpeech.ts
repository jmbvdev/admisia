import type { Language } from '../../../shared/i18n/locale'
import { audioSamples } from './audioSamples'
import { liveDictation } from './dictation'

// One engine per recording. Idle preparation never requests access to the microphone.
// Only one request runs at a time, so previews and final decoding share memory.
export function speechEngine(
  language: Language,
  signal: AbortSignal,
  stage?: (stage: string) => void,
) {
  signal.throwIfAborted()
  const worker = new Worker(new URL('./speech.worker.ts', import.meta.url), {
    type: 'module',
  })
  const interrupt =
    globalThis.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined'
      ? new Int32Array(new SharedArrayBuffer(4))
      : undefined
  let pending:
    | {
        resolve: (text: string) => void
        reject: (reason: Error) => void
        partial?: (text: string) => void
      }
    | undefined
  let closed = false
  let finishing = false
  let previous = Promise.resolve()
  function close() {
    if (closed) return
    closed = true
    signal.removeEventListener('abort', close)
    worker.terminate()
    pending?.reject(signal.reason ?? Error('speech'))
    pending = undefined
  }
  signal.addEventListener('abort', close, { once: true })
  worker.onerror = close
  worker.onmessage = ({ data }) => {
    if (data.stage) return stage?.(data.stage)
    if (data.ready) {
      pending?.resolve('')
      pending = undefined
      return
    }
    if (typeof data.partial === 'string') {
      if (!finishing) pending?.partial?.(data.partial)
      return
    }
    if (data.error) return close()
    if (data.text?.trim()) pending?.resolve(data.text.trim())
    else pending?.reject(Error('empty'))
    pending = undefined
  }
  function run(
    audio: Float32Array,
    mode: 'prepare' | 'preview' | 'final',
    partial?: (text: string) => void,
  ) {
    const preview = mode === 'preview'
    const next = previous.then(() => {
      if (closed || (finishing && preview)) throw Error('speech')
      return new Promise<string>((resolve, reject) => {
        pending = { resolve, reject, partial }
        worker.postMessage(
          {
            language,
            audio,
            interrupt: preview ? interrupt : undefined,
            ...(preview && { preview: true }),
            ...(mode === 'prepare' && { prepare: true }),
          },
          [audio.buffer],
        )
      })
    })
    previous = next.then(
      () => {},
      () => {},
    )
    return next
  }
  return {
    prepare: () => run(new Float32Array(16000), 'prepare'),
    preview: (audio: Float32Array, partial?: (text: string) => void) =>
      run(audio, 'preview', partial),
    final(audio: Float32Array | Promise<Float32Array>) {
      finishing = true
      if (interrupt) Atomics.store(interrupt, 0, 1)
      return Promise.resolve(audio).then((samples) => run(samples, 'final'))
    },
    close,
  }
}

export async function browserDictation(
  stream: MediaStream,
  update: (value: string) => void,
  language: Language,
  prepared?: ReturnType<typeof speechEngine>,
) {
  const engine = prepared ?? speechEngine(language, AbortSignal.timeout(420000))
  // Recording still works without AudioWorklet. The final pass uses MediaRecorder.
  const tap = await liveDictation(
    stream,
    update,
    language,
    engine.preview,
  ).catch(() => undefined)
  return {
    cancel() {
      engine.close()
      tap?.cancel()
    },
    async finish(file: File) {
      tap?.cancel()
      try {
        return await engine.final(audioSamples(file))
      } catch {
        return ''
      } finally {
        engine.close()
      }
    },
  }
}

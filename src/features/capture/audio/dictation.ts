import type { Language } from '../../../shared/i18n/locale'
import { encodeWave } from './waveform'

const rate = 16000
// Cut only on a pause. Unbroken speech stays together for a complete pass.
export class SpeechSegments {
  private readonly pauseAfter: number
  constructor(pauseAfterSeconds = 12) {
    this.pauseAfter = rate * pauseAfterSeconds
  }
  private frames: Float32Array[] = []
  private size = 0
  private quiet = 0
  private voiced = 0
  private sincePreview = 0
  push(frame: Float32Array) {
    this.frames.push(frame)
    this.size += frame.length
    let energy = 0
    for (const v of frame) energy += v * v
    if (energy / frame.length < 0.000025) this.quiet += frame.length
    else {
      this.quiet = 0
      this.voiced += frame.length
      this.sincePreview += frame.length
    }
    if (this.size >= this.pauseAfter && this.quiet >= rate * 0.3)
      return this.flush()
  }
  // Skip silence, and never enqueue a snapshot while the previous one is decoding.
  browserPreview() {
    if (this.size < rate * 1.2 || this.sincePreview < rate * 0.5) return
    this.sincePreview = 0
    return this.snapshot()
  }
  snapshot() {
    const data = this.voiced ? new Float32Array(this.size) : undefined
    let offset = 0
    if (data)
      for (const frame of this.frames) {
        data.set(frame, offset)
        offset += frame.length
      }
    return data
  }
  flush() {
    const data = this.snapshot()
    this.frames = []
    this.size = 0
    this.quiet = 0
    this.voiced = 0
    this.sincePreview = 0
    return data
  }
}
export async function transcribeSegment(
  samples: Float32Array,
  signal: AbortSignal,
  language: Language = 'es',
) {
  const response = await fetch('/api/local/transcribe', {
    method: 'POST',
    headers: { 'X-Admisia': 'local', 'X-Admisia-Language': language },
    signal,
    body: encodeWave(samples),
  })
  if (!response.ok) throw Error('Local transcription unavailable')
  const { text } = await response.json()
  if (typeof text !== 'string' || !text.trim())
    throw Error('Missing transcript')
  return text.trim()
}
export async function liveDictation(
  stream: MediaStream,
  update: (value: string) => void,
  language: Language,
  previewSegment?: (
    audio: Float32Array,
    partial: (text: string) => void,
  ) => Promise<string>,
) {
  const context = new AudioContext({ sampleRate: rate })
  const controller = new AbortController()
  const parts = new SpeechSegments(previewSegment ? 6 : 12)
  let transcript = ''
  let visible = ''
  function show(value: string) {
    if (!controller.signal.aborted && value !== visible) {
      visible = value
      update(value)
    }
  }
  let failed = false
  let queue = Promise.resolve()
  let queued = 0
  let previewAt = rate * 6
  let pendingSamples = 0
  function schedule(chunk?: Float32Array, preview = false) {
    if (!chunk || failed) return
    queued++
    queue = queue
      .then(async () => {
        if (failed) return
        const words = await (previewSegment
          ? previewSegment(chunk, (partial) => {
              const next = (transcript + ' ' + partial).trim()
              if (next.length > visible.length) show(next)
            })
          : transcribeSegment(chunk, controller.signal, language))
        const result = (transcript + ' ' + words).trim()
        if (!preview) transcript = result
        show(result)
      })
      .catch(() => {
        if (!preview) failed = true
      })
      .finally(() => {
        queued--
      })
  }
  try {
    await context.resume()
    await context.audioWorklet.addModule('/dictation-worklet.js')
    const input = context.createMediaStreamSource(stream)
    const node = new AudioWorkletNode(context, 'dictation', {
      channelCount: 1,
      channelCountMode: 'explicit',
    })
    let resolve!: () => void
    const drained = {
      promise: new Promise<void>((done) => {
        resolve = done
      }),
      resolve,
    }
    node.port.onmessage = ({ data }) => {
      if (data === null) {
        drained.resolve()
        return
      }
      pendingSamples += data.length
      const complete = parts.push(data)
      if (complete) {
        schedule(complete)
        pendingSamples = 0
        previewAt = rate * 14
      } else if (previewSegment && !queued) {
        schedule(parts.browserPreview(), true)
      } else if (!queued && pendingSamples >= previewAt) {
        schedule(parts.snapshot(), true)
        previewAt += rate * 15
      }
    }
    node.onprocessorerror = () => {
      failed = true
      drained.resolve()
    }
    input.connect(node).connect(context.destination)
    let closed = false
    function close() {
      if (closed) return
      closed = true
      node.port.close()
      input.disconnect()
      node.disconnect()
      if (context.state !== 'closed') void context.close()
    }
    return {
      cancel() {
        controller.abort()
        failed = true
        drained.resolve()
        close()
      },
      async finish() {
        node.port.postMessage('flush')
        const timeout = setTimeout(() => {
          failed = true
          drained.resolve()
        }, 1500)
        await drained.promise
        clearTimeout(timeout)
        close()
        schedule(parts.flush())
        await queue
        return failed ? '' : transcript
      },
    }
  } catch (error) {
    await context.close()
    throw error
  }
}

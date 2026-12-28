import {
  env,
  pipeline,
  StoppingCriteria,
  StoppingCriteriaList,
  TextStreamer,
} from '@huggingface/transformers'
import type { Language } from '../../../shared/i18n/locale'

env.allowLocalModels = false
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.numThreads =
    self.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined'
      ? Math.max(
          1,
          Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2)),
        )
      : 1
  env.backends.onnx.wasm.wasmPaths = self.location.origin + '/inference/'
}

// A shared flag lets the UI interrupt a provisional decode between tokens.
// Final inference never receives this stopping criterion.
class PreviewStop extends StoppingCriteria {
  private readonly flag: Int32Array
  constructor(flag: Int32Array) {
    super()
    this.flag = flag
  }
  override _call(ids: number[][]) {
    return ids.map(() => Atomics.load(this.flag, 0) !== 0)
  }
}

const model = pipeline(
  'automatic-speech-recognition',
  'onnx-community/whisper-base',
  {
    revision: '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c',
    dtype: 'q8',
    device: 'wasm',
  },
).catch(() => {
  self.postMessage({ error: true })
  return null
})
self.onmessage = async ({
  data,
}: {
  data: {
    audio: Float32Array
    language: Language
    interrupt?: Int32Array
    preview?: boolean
    prepare?: boolean
  }
}) => {
  try {
    const transcribe = await model
    if (!transcribe) return
    if (data.prepare) {
      // Prime the WASM kernels with silence, before opening the microphone.
      await transcribe(data.audio, {
        language: data.language === 'es' ? 'spanish' : 'english',
        task: 'transcribe',
        max_new_tokens: 4,
      })
      self.postMessage({ ready: true })
      return
    }
    self.postMessage({ stage: 'transcribe' })
    const options: {
      stopping_criteria?: StoppingCriteriaList
      streamer?: TextStreamer
    } = {}
    if (data.preview) {
      let words = ''
      options.streamer = new TextStreamer(transcribe.tokenizer, {
        skip_prompt: true,
        skip_special_tokens: true,
        callback_function: (piece) => {
          words += piece
          if (piece.trim()) self.postMessage({ partial: words.trim() })
        },
      })
    }
    if (data.interrupt) {
      options.stopping_criteria = new StoppingCriteriaList()
      options.stopping_criteria.push(new PreviewStop(data.interrupt))
    }
    const output = await transcribe(data.audio, {
      language: data.language === 'es' ? 'spanish' : 'english',
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
      ...options,
    })
    self.postMessage({
      text: Array.isArray(output)
        ? output.map((item) => item.text).join(' ')
        : output.text,
    })
  } catch (error) {
    console.error(
      'Speech recognition failed',
      error instanceof Error ? error.name : 'error',
    )
    self.postMessage({ error: true })
  }
}

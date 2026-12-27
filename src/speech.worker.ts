import { env, pipeline } from '@huggingface/transformers'
import type { Language } from './locale'

env.allowLocalModels = false
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.numThreads = 1
  env.backends.onnx.wasm.wasmPaths = self.location.origin + '/inference/'
}

self.onmessage = async ({
  data,
}: {
  data: { audio: Float32Array; language: Language }
}) => {
  try {
    const transcribe = await pipeline(
      'automatic-speech-recognition',
      'onnx-community/whisper-base',
      {
        revision: '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c',
        dtype: 'q8',
        device: 'wasm',
      },
    )
    self.postMessage({ stage: 'transcribe' })
    const output = await transcribe(data.audio, {
      language: data.language === 'es' ? 'spanish' : 'english',
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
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

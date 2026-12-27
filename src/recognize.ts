import { speechEngine } from './browserSpeech'
import { audioSamples, png } from './device'
import type { Language } from './locale'

export async function recognize(
  file: File,
  kind: 'audio' | 'slip',
  language: Language,
  signal: AbortSignal,
  stage: (stage: string) => void,
) {
  const timeout = AbortSignal.timeout(240000)
  const stop = AbortSignal.any([signal, timeout])
  if (kind === 'audio') {
    const audio = await audioSamples(file)
    stop.throwIfAborted()
    stage('speechModel')
    const engine = speechEngine(language, stop, stage)
    try {
      return await engine.final(audio)
    } finally {
      engine.close()
    }
  }
  stage('ocr')
  const { createWorker, OEM } = await import('tesseract.js')
  const image = await png(file)
  stop.throwIfAborted()
  const path = location.origin + '/inference'
  const worker = await createWorker(
    language === 'es' ? 'spa' : 'eng',
    OEM.LSTM_ONLY,
    {
      workerPath: path + '/worker.min.js',
      workerBlobURL: false,
      corePath: path,
      langPath: path,
    },
  )
  try {
    stop.throwIfAborted()
    const result = await Promise.race([
      worker.recognize(image),
      new Promise<never>((_, reject) => {
        stop.addEventListener('abort', () => reject(stop.reason), {
          once: true,
        })
      }),
    ])
    const text = result.data.text.trim()
    if (!text) throw Error('empty')
    return text
  } finally {
    await worker.terminate()
  }
}

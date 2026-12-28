import { speechEngine } from '../audio/browserSpeech'
import { audioSamples } from '../audio/audioSamples'
import { png } from './png'
import type { Language } from '../../../shared/i18n/locale'
import { untilAbort } from './untilAbort'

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
    const audio = await untilAbort(audioSamples(file), stop)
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
  stop.throwIfAborted()
  const image = await untilAbort(png(file), stop)
  stop.throwIfAborted()
  const path = location.origin + '/inference'
  const worker = await untilAbort(
    createWorker(language === 'es' ? 'spa' : 'eng', OEM.LSTM_ONLY, {
      workerPath: path + '/worker.min.js',
      workerBlobURL: false,
      corePath: path,
      langPath: path,
    }),
    stop,
    (worker) => worker.terminate(),
  )
  try {
    stop.throwIfAborted()
    const result = await untilAbort(worker.recognize(image), stop)
    const text = result.data.text.trim()
    if (!text) throw Error('empty')
    return text
  } finally {
    await worker.terminate()
  }
}

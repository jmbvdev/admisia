import type { Language } from '../../../shared/i18n/locale'
import { z } from 'zod'
import { validate, type Extractor, type Kind } from '../../../domain/admissions'
import { untilAbort } from './untilAbort'

const env = import.meta.env
const endpoints = {
  audio: [env.VITE_WHISPER_SPACE, env.VITE_WHISPER_PATH || '/transcribe'],
  note: [env.VITE_QWEN_SPACE, env.VITE_QWEN_PATH || '/extract'],
  slip: [env.VITE_VL_SPACE, env.VITE_VL_PATH || '/read_slip'],
}
export function configured(kind: Kind) {
  return Boolean(endpoints[kind][0] && (kind !== 'audio' || endpoints.note[0]))
}
async function request(
  kind: Kind,
  input: string | File,
  language: Language,
  signal: AbortSignal,
) {
  const [space, path] = endpoints[kind]
  if (!space || !/^[-\w]+\/[-.\w]+$/.test(space))
    throw Error('Invalid public Space ID')
  const { Client, handle_file } = await import('@gradio/client')
  signal.throwIfAborted()
  const client = await untilAbort(Client.connect(space), signal, (connection) =>
    connection.close(),
  )
  try {
    signal.throwIfAborted()
    const result = await untilAbort(
      client.predict(path, [
        typeof input === 'string' ? input : handle_file(input),
        ...(env.VITE_GRADIO_LANGUAGE_INPUT === 'true' ? [language] : []),
      ]),
      signal,
    )
    signal.throwIfAborted()
    const [value] = z.array(z.unknown()).parse(result.data)
    return value
  } finally {
    client.close()
  }
}
export const gradio: Extractor = {
  async extract({ kind, file, text, language = 'es', signal }) {
    if (!configured(kind)) throw Error('Missing configuration')
    const timeout = AbortSignal.timeout(240000)
    const stop = signal ? AbortSignal.any([signal, timeout]) : timeout
    stop.throwIfAborted()
    if (kind === 'slip' && file) {
      const output = z
        .object({ text: z.string().min(1), rows: z.unknown() })
        .parse(await request(kind, file, language, stop))
      return {
        text: output.text,
        rows: validate(output.rows, output.text, language),
      }
    }
    if (kind === 'audio' && file)
      text = z
        .string()
        .trim()
        .min(1)
        .parse(await request(kind, file, language, stop))
    if (!text.trim()) throw Error('Missing source')
    return {
      text,
      rows: validate(
        await request('note', text, language, stop),
        text,
        language,
      ),
    }
  },
}

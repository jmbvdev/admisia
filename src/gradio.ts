import type { Language } from './locale'
import { z } from 'zod'
import { validate, type Extractor, type Kind } from './domain'

const env = import.meta.env
const endpoints = {
  audio: [env.VITE_WHISPER_SPACE, env.VITE_WHISPER_PATH || '/transcribe'],
  note: [env.VITE_QWEN_SPACE, env.VITE_QWEN_PATH || '/extract'],
  slip: [env.VITE_VL_SPACE, env.VITE_VL_PATH || '/read_slip'],
}
export function configured(kind: Kind) {
  return Boolean(endpoints[kind][0] && (kind !== 'audio' || endpoints.note[0]))
}
async function request(kind: Kind, input: string | File, language: Language) {
  const [space, path] = endpoints[kind]
  if (!space || !/^[-\w]+\/[-.\w]+$/.test(space))
    throw Error('Invalid public Space ID')
  const { Client, handle_file } = await import('@gradio/client')
  const client = await Client.connect(space)
  try {
    const result = await client.predict(path, [
      typeof input === 'string' ? input : handle_file(input),
      ...(env.VITE_GRADIO_LANGUAGE_INPUT === 'true' ? [language] : []),
    ])
    const [value] = z.array(z.unknown()).parse(result.data)
    return value
  } finally {
    client.close()
  }
}
export const gradio: Extractor = {
  async extract({ kind, file, text, language = 'es' }) {
    if (!configured(kind)) throw Error('Missing configuration')
    if (kind === 'slip' && file) {
      const output = z
        .object({ text: z.string().min(1), rows: z.unknown() })
        .parse(await request(kind, file, language))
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
        .parse(await request(kind, file, language))
    if (!text.trim()) throw Error('Missing source')
    return {
      text,
      rows: validate(await request('note', text, language), text, language),
    }
  },
}

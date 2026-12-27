import type { Language } from './locale'
import { encodeWave } from './waveform'
import { validate, type Extractor } from './domain'
import { z } from 'zod'
export async function audioSamples(file: File) {
  const context = new OfflineAudioContext(1, 1, 16000)
  const buffer = await context.decodeAudioData(await file.arrayBuffer())
  if (buffer.duration > 180) throw Error('duration')
  const data = buffer.getChannelData(0)
  return data
}
export async function png(file: File) {
  const image = await createImageBitmap(file)
  const ratio = Math.min(1, 1200 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = image.width * ratio
  canvas.height = image.height * ratio
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error('image')))),
  )
}
const field = z.string().trim().nullable()
const output = z.object({
  text: z.string().min(1),
  rows: z.array(
    z.object({ name: field, date: field, department: field, reason: field }),
  ),
})
export function normalize(value: unknown, language: Language = 'es') {
  const { rows, text } = output.parse(value)
  return {
    text,
    rows: validate(
      rows.map((row) => {
        const name = row.name && text.includes(row.name) ? row.name : null
        // Whisper can change capitalization between mentions. Keep offsets in the original text.
        const start = name
          ? text.toLowerCase().lastIndexOf(name.toLowerCase())
          : -1
        const passage = text.slice(start, start + 160).split(/\n/)[0]
        const sentences = passage.split(/(?<=\.)\s+/)
        const extra =
          /^(Es el |La fecha |Fecha |The (?:correct )?date |Date |It is )/i.test(
            sentences[1] ?? '',
          )
        const excerpt =
          start < 0
            ? null
            : passage
                .slice(
                  0,
                  extra
                    ? sentences[0].length + 1 + sentences[1].length
                    : sentences[0].length,
                )
                .trim() || null
        const date =
          row.date?.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, (_, a, b, year) =>
            language === 'en' && Number(b) > 12
              ? year + '-' + a + '-' + b
              : year + '-' + b + '-' + a,
          ) ?? null
        return {
          ...row,
          date,
          name,
          excerpt,
          department: row.department
            ? row.department[0].toUpperCase() + row.department.slice(1)
            : null,
          reason: row.reason
            ? row.reason[0].toUpperCase() + row.reason.slice(1)
            : null,
        }
      }),
      text,
      language,
    ),
  }
}
export const device: Extractor = {
  async extract({ kind, file, text, signal, onStage, language = 'es' }) {
    const body =
      kind === 'note'
        ? text
        : kind === 'audio'
          ? encodeWave(await audioSamples(file!))
          : await png(file!)
    const response = await fetch('/api/local/' + kind, {
      method: 'POST',
      headers: {
        'X-Admisia': 'local',
        'X-Admisia-Language': language,
        Accept: 'application/x-ndjson',
      },
      signal,
      body,
    })
    if (!response.ok) throw Error(String(response.status))
    if (!response.body) throw Error('empty')
    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader()
    let buffer = ''
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      buffer += chunk.value
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        const data = JSON.parse(line)
        if (data.error) throw Error(String(data.error))
        if (data.stage) onStage?.(data.stage)
        if (data.result) {
          onStage?.('validate')
          return normalize(data.result, language)
        }
      }
    }
    throw Error('Incomplete response')
  },
}

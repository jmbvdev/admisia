import { validate, type Extractor } from '../../../domain/admissions'
import { demo, sampleText } from '../../../fixtures/samples'
import { browserNoteRows } from './browserRows'

export const localNotes: Extractor = {
  async extract({ kind, text, language = 'es' }) {
    if (text === sampleText(kind, language))
      return { text, rows: demo(kind, language) }
    if (kind !== 'note') throw Error('Missing endpoint')
    if (!text.includes('|'))
      return { text, rows: browserNoteRows(text, language) }
    const rows = text
      .split('\n')
      .filter((line) => line.trim())
      .map((excerpt) => {
        const parts = excerpt.split('|').map((s) => s.trim() || null)
        if (parts.length !== 4) throw Error('Invalid format')
        const [name, date, department, reason] = parts
        return { name, date, department, reason, excerpt }
      })
    return { text, rows: validate(rows, text, language) }
  },
}

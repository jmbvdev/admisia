import type { Language } from './locale'
import { validate, type Kind, type Patient, type Extractor } from './domain'

export const samples = {
  audio: {
    label: 'Audio',
    action: 'Probar con un audio',
    text: 'Buenos días. Tengo tres citas para registrar.\n\nPrimero, Marta Ruiz, para Cardiología el 18 de mayo de 2026, por revisión anual.\n\nDespués, Javier López, para Traumatología por dolor de rodilla. La fecha está pendiente de confirmar.\n\nY por último, Lucía Torres, para Dermatología el 12 de mayo de 2026, por revisión de lunares.\n\nPerdón, corrijo la cita de Marta Ruiz. Es el 15 de mayo de 2026, no el 18.',
  },
  slip: {
    label: 'Papeleta',
    action: 'Probar con una papeleta',
    text: 'Centro Médico Alameda\nCita de consultas externas\nElena Soto · 21/05/2026\nOftalmología · Control de visión',
  },
  note: {
    label: 'Nota',
    action: 'Probar con una nota',
    text: 'Registrar a Bruno Gil en Neurología el 11 de junio de 2026 por seguimiento.\n\nAna Vidal, Cardiología, para revisión. Fecha por decidir.',
  },
}
const outputs: Record<Kind, Patient[]> = {
  audio: [
    {
      name: 'Marta Ruiz',
      date: '2026-05-15',
      department: 'Cardiología',
      reason: 'Revisión anual',
      excerpt:
        'corrijo la cita de Marta Ruiz. Es el 15 de mayo de 2026, no el 18.',
    },
    {
      name: 'Javier López',
      date: null,
      department: 'Traumatología',
      reason: 'Dolor de rodilla',
      excerpt: 'La fecha está pendiente de confirmar.',
    },
    {
      name: 'Lucía Torres',
      date: '2026-05-12',
      department: 'Dermatología',
      reason: 'Revisión de lunares',
      excerpt: 'Lucía Torres, para Dermatología el 12 de mayo de 2026',
    },
  ],
  slip: [
    {
      name: 'Elena Soto',
      date: '2026-05-21',
      department: 'Oftalmología',
      reason: 'Control de visión',
      excerpt: 'Elena Soto · 21/05/2026',
    },
  ],
  note: [
    {
      name: 'Bruno Gil',
      date: '2026-06-11',
      department: 'Neurología',
      reason: 'Seguimiento',
      excerpt:
        'Bruno Gil en Neurología el 11 de junio de 2026 por seguimiento.',
    },
    {
      name: 'Ana Vidal',
      date: null,
      department: 'Cardiología',
      reason: 'Revisión',
      excerpt: 'Ana Vidal, Cardiología, para revisión. Fecha por decidir.',
    },
  ],
}
const truth: Record<Kind, (string | null)[][]> = {
  audio: [
    ['Marta Ruiz', '2026-05-15', 'Cardiología', 'Revisión anual'],
    ['Javier López', null, 'Traumatología', 'Dolor de rodilla'],
    ['Lucía Torres', '2026-05-12', 'Dermatología', 'Revisión de lunares'],
  ],
  slip: [['Elena Soto', '2026-05-21', 'Oftalmología', 'Control de visión']],
  note: [
    ['Bruno Gil', '2026-06-11', 'Neurología', 'Seguimiento'],
    ['Ana Vidal', null, 'Cardiología', 'Revisión'],
  ],
}
const englishText = {
  audio:
    'Good morning. I have three appointments to register.\n\nFirst, Alice Smith, for Cardiology on May 18, 2026, for an annual checkup.\n\nNext, James Wilson, for Orthopedics because of knee pain. The date is still pending.\n\nFinally, Emily Brown, for Dermatology on May 12, 2026, for a skin check.\n\nCorrection for Alice Smith. The correct date is May 15, 2026, not May 18.',
  slip: 'Alameda Medical Center\nOutpatient appointment\nSarah Miller · May 21, 2026\nOphthalmology · Eye exam',
  note: 'Register David Lee in Neurology on June 11, 2026 for a follow-up.\n\nEmma Davis, Cardiology, for a checkup. Date to be confirmed.',
}

const englishOutput: Record<Kind, Patient[]> = {
  audio: [
    {
      name: 'Alice Smith',
      date: '2026-05-15',
      department: 'Cardiology',
      reason: 'Annual checkup',
      excerpt:
        'Correction for Alice Smith. The correct date is May 15, 2026, not May 18.',
    },
    {
      name: 'James Wilson',
      date: null,
      department: 'Orthopedics',
      reason: 'Knee pain',
      excerpt: 'The date is still pending.',
    },
    {
      name: 'Emily Brown',
      date: '2026-05-12',
      department: 'Dermatology',
      reason: 'Skin check',
      excerpt: 'Emily Brown, for Dermatology on May 12, 2026',
    },
  ],
  slip: [
    {
      name: 'Sarah Miller',
      date: '2026-05-21',
      department: 'Ophthalmology',
      reason: 'Eye exam',
      excerpt: 'Sarah Miller · May 21, 2026',
    },
  ],
  note: [
    {
      name: 'David Lee',
      date: '2026-06-11',
      department: 'Neurology',
      reason: 'Follow-up',
      excerpt: 'David Lee in Neurology on June 11, 2026 for a follow-up.',
    },
    {
      name: 'Emma Davis',
      date: null,
      department: 'Cardiology',
      reason: 'Checkup',
      excerpt: 'Emma Davis, Cardiology, for a checkup. Date to be confirmed.',
    },
  ],
}
const englishTruth: typeof truth = {
  audio: [
    ['Alice Smith', '2026-05-15', 'Cardiology', 'Annual checkup'],
    ['James Wilson', null, 'Orthopedics', 'Knee pain'],
    ['Emily Brown', '2026-05-12', 'Dermatology', 'Skin check'],
  ],
  slip: [['Sarah Miller', '2026-05-21', 'Ophthalmology', 'Eye exam']],
  note: [
    ['David Lee', '2026-06-11', 'Neurology', 'Follow-up'],
    ['Emma Davis', null, 'Cardiology', 'Checkup'],
  ],
}

export function sampleText(kind: Kind, language: Language) {
  return language === 'en' ? englishText[kind] : samples[kind].text
}
export function samplePath(kind: Exclude<Kind, 'note'>, language: Language) {
  if (kind === 'audio')
    return language === 'en' ? 'dictation.wav' : 'dictado.wav'
  return language === 'en' ? 'slip.png' : 'papeleta.png'
}
export function reference(kind: Kind, language: Language = 'es'): Patient[] {
  return (language === 'en' ? englishTruth : truth)[kind].map(
    ([name, date, department, reason]) => ({
      name,
      date,
      department,
      reason,
      excerpt: null,
    }),
  )
}
export const kinds = Object.keys(samples) as Kind[]
export function demo(kind: Kind, language: Language = 'es') {
  return validate(
    (language === 'en' ? englishOutput : outputs)[kind],
    sampleText(kind, language),
    language,
  )
}
export const local: Extractor = {
  async extract({ kind, text, language = 'es' }) {
    if (text === sampleText(kind, language))
      return { text, rows: demo(kind, language) }
    if (kind !== 'note') throw Error('Missing endpoint')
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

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
export function reference(kind: Kind): Patient[] {
  return truth[kind].map(([name, date, department, reason]) => ({
    name,
    date,
    department,
    reason,
    excerpt: null,
  }))
}
export const kinds = Object.keys(samples) as Kind[]
export function demo(kind: Kind) {
  return validate(outputs[kind], samples[kind].text)
}
export const local: Extractor = {
  async extract({ kind, text }) {
    if (text === samples[kind].text) return { text, rows: demo(kind) }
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
    return { text, rows: validate(rows, text) }
  },
}

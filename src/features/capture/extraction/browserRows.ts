import { spanishDatePattern, validate, type Patient } from '../../../domain/admissions'
import type { Language } from '../../../shared/i18n/locale'
import { readIdentityDocument } from './identityDocument'

// Only propose dates that can be traced to an explicit day, month and year.
function appointmentDate(text: string, language: Language) {
  const candidates = new Set<string>()
  const add = (y: string, m: number, d: number) => {
    if (+y >= 1900 && +y < 2100)
      candidates.add(
        [y, String(m).padStart(2, '0'), String(d).padStart(2, '0')].join('-'),
      )
  }
  for (const [, year, month, day] of text.matchAll(
    /\b(\d{4})-(\d{2})-(\d{2})\b/g,
  ))
    add(year, +month, +day)
  for (const [, first, second, year] of text.matchAll(
    /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/g,
  )) {
    if (language === 'en' && +second > 12) add(year, +first, +second)
    else if (language === 'es' || +first > 12 || +first === +second)
      add(year, +second, +first)
  }
  const months = new Intl.DateTimeFormat(language, {
    month: 'long',
    timeZone: 'UTC',
  })
  for (let m = 1; m <= 12; m++) {
    const month = months.format(new Date(Date.UTC(2026, m - 1, 1)))
    const patterns =
      language === 'es'
        ? [spanishDatePattern('(\\d{1,2})', month, '(\\d{4})')]
        : [
            month + ' (\\d{1,2})(?:st|nd|rd|th)?,? (\\d{4})',
            '(\\d{1,2})(?:st|nd|rd|th)? (?:of )?' + month + ',? (\\d{4})',
          ]
    for (const pattern of patterns)
      for (const [, day, year] of text.matchAll(
        new RegExp('\\b' + pattern + '\\b', 'gi'),
      ))
        add(year, m, +day)
  }
  const date = [...candidates][0]
  return candidates.size === 1 &&
    new Date(date + 'T00:00:00Z').toJSON()?.startsWith(date)
    ? date
    : null
}

const service =
  /\b(?:cardiolog[ií]a|dermatolog[ií]a|traumatolog[ií]a|oftalmolog[ií]a|neurolog[ií]a|pediatr[ií]a|medicina general|ginecolog[ií]a|urolog[ií]a|oncolog[ií]a|fisioterapia|radiolog[ií]a|psiquiatr[ií]a|cardiology|dermatology|orthop[ae]?edics|ophthalmology|neurology|pediatrics|general medicine|gynecology|urology|oncology|physiotherapy|radiology|psychiatry)\b/i
const capital = (s?: string) =>
  s?.trim() ? s.trim()[0].toUpperCase() + s.trim().slice(1) : null

const appointmentPhrase =
  /\b(?:tiene\s+(?:una\s+|su\s+)?cita|has\s+(?:an|a|the)\s+appointment)\b/i

function patientName(line: string) {
  const prefix = line.replace(
    /^(?:(?:primero|después|luego|y por último|first|next|finally|lastly)[,: ]+)?(?:(?:paciente|nombre(?: del paciente)?|patient(?: name)?|name|cita para|appointment for|registrar a|register)[: ,]+)?/i,
    '',
  )
  const [subject, appointment] = prefix.split(appointmentPhrase, 2)
  const name = subject
    .split(
      /[,;:\d|·]|\s[-–—]\s|\s(?:para|por|en|el|for|on|in|fecha|date|servicio|department|the correct date)\s/i,
    )[0]
    .split(service)[0]
    .trim()
  if (
    /^(?:centro|hospital|clínica|consulta|servicio|motivo|fecha|reason|department|date|medical|outpatient|clinic|la fecha|the date|el paciente|la paciente|the patient|hoy|mañana|él|ella|he|she|today|tomorrow)\b/i.test(
      name,
    )
  )
    return null
  // A single given name is useful when explicitly linked to an appointment.
  if (appointment === undefined && !name.includes(' ')) return null
  return /^[\p{L}'’-]+(?: [\p{L}'’-]+){0,5}$/u.test(name) ? name : null
}

function slipRow(text: string, language: Language): Patient {
  const lines = text
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
  const nameLine =
    lines.find((s) => /^(?:paciente|nombre|patient|name)\b/i.test(s)) ??
    lines.find(
      (s) =>
        (appointmentDate(s, language) || /\d{1,2}\/\d{1,2}\/\d{4}/.test(s)) &&
        patientName(s),
    )
  const departmentLine = lines.find((s) => service.test(s))
  const dept =
    departmentLine?.match(service)?.[0] ??
    text.match(/(?:servicio|department|especialidad)[: ]+([^,;\n|]+)/i)?.[1]
  const reason =
    text.match(
      /(?:motivo(?: de consulta)?|reason(?: for visit)?)[: ]+([^;\n|]+)/i,
    )?.[1] ??
    departmentLine?.split(service)[1]?.match(/^\s*[-–·|:]\s*(.+)$/)?.[1]
  return {
    name: nameLine ? patientName(nameLine) : null,
    date: appointmentDate(text, language),
    department: capital(dept),
    reason: capital(reason),
    excerpt: nameLine?.slice(0, 240) ?? null,
  }
}

function spokenReason(text: string, explicit = false) {
  const reason = text
    .split(/\s*[,;]?\s*\b(?:perd[oó]n|mejor dicho|sorry)\b/i, 1)[0]
    .replace(/[,;:.!?\s]+$/, '')
    .trim()
  // An unrecognized specialty can be transcribed after "por". Leave it for review.
  return !explicit && /^(?:(?:la|el)\s+)?[\p{L}]+log[ií]a$/iu.test(reason)
    ? null
    : capital(reason)
}

function spokenRows(text: string, language: Language) {
  const rows: Patient[] = []
  const parts = text.split(
    /(?<=[.!?])\s+|\n+|(?=\b(?:corrijo|rectifico|correction for)\b)/i,
  )
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim()
    const previous = rows.at(-1)
    if (
      /^(?:perdón,? )?(?:corrijo|corrigo|rectifico|correction|i correct)\b/i.test(
        part,
      )
    ) {
      const matches = rows.filter(
        (row) =>
          row.name && part.toLowerCase().includes(row.name.toLowerCase()),
      )
      if (matches.length === 1) {
        const correction =
          part +
          (/^(?:es el |the correct date |it is )/i.test(parts[i + 1] ?? '')
            ? ' ' + parts[++i]
            : '')
        matches[0].date = appointmentDate(correction, language)
        if (text.includes(correction))
          matches[0].excerpt = correction.slice(0, 240)
      }
      continue
    }
    const dept = part.match(service)?.[0]
    const date = appointmentDate(part, language)
    if (
      !dept &&
      !date &&
      !appointmentPhrase.test(part) &&
      !/^(?:paciente|patient|nombre|name|cita para|appointment for)\b/i.test(
        part,
      )
    ) {
      if (previous && !previous.reason && /^(?:por |for )/i.test(part))
        previous.reason = spokenReason(
          part.replace(/^(?:por |for (?:an? )?)/i, ''),
        )
      continue
    }
    const name = patientName(part)
    const rest = dept
      ? part.slice(part.indexOf(dept) + dept.length)
      : name
        ? part.slice(part.indexOf(name) + name.length)
        : part
    const reasonMatch = rest.match(
      /\b(por |motivo[: ]+|because of |for (?:an? )?|reason[: ]+)([^.;\n!?]+)/i,
    )
    const reason = reasonMatch
      ? spokenReason(
          reasonMatch[2],
          /^(?:motivo|reason)\b/i.test(reasonMatch[1]),
        )
      : null
    if (
      !name &&
      previous &&
      (!dept || !previous.department) &&
      (!date || !previous.date) &&
      /^(?:fecha|date|servicio|department|el |on )/i.test(part)
    ) {
      previous.date ??= date
      previous.department ??= capital(dept)
      previous.reason ??= reason
      continue
    }
    rows.push({
      name,
      department: capital(dept),
      date,
      reason,
      excerpt: part.slice(0, 240),
    })
  }
  return rows
}

export function browserRows(
  text: string,
  kind: 'audio' | 'slip',
  language: Language,
) {
  if (kind === 'slip') {
    const identity = readIdentityDocument(text)
    if (identity) {
      return [
        {
          name: identity.name,
          department: null,
          date: null,
          reason: null,
          excerpt: null,
        },
      ]
    }
  }
  const rows =
    kind === 'audio' ? spokenRows(text, language) : [slipRow(text, language)]
  // Unrecognized layouts still allow manual entry alongside the original source.
  if (!rows.length)
    rows.push({
      name: null,
      department: null,
      reason: null,
      date: null,
      excerpt: null,
    })
  return validate(rows, text, language)
}

export function browserNoteRows(text: string, language: Language) {
  const rows = text
    .split(/\n+/)
    .filter((line) => line.trim())
    .flatMap((line) => {
      const entries = spokenRows(line.trim(), language)
      if (!entries.length || entries.some((row) => !row.name))
        throw Error('Invalid format')
      return entries
    })
  return validate(rows, text, language)
}

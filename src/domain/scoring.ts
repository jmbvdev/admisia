import { fields, type Patient } from './admissions'

export function evaluate(expected: Patient[], actual: Patient[]) {
  let exact = 0,
    pending = 0,
    unknown = 0
  expected.forEach((row, i) =>
    fields.forEach((k) => {
      if (row[k] === null) {
        unknown++
        if (actual[i]?.[k] === null) pending++
      } else if (row[k] === actual[i]?.[k]) exact++
    }),
  )
  return {
    exact,
    total: Math.max(expected.length, actual.length) * 4 - unknown,
    pending,
    unknown,
  }
}

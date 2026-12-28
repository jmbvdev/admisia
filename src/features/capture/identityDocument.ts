const surnamesLabel = /\bAPELLIDOS?(?:\s*\/\s*COGNOMS?)?\b/i
const givenNamesLabel = /\b(?:NOMBRES?(?:\s*\/\s*NOM)?|NOM)\b/i
const identityLabel =
  /\b(?:DNI|NIE|documento nacional de identidad|document d['’]identitat|emisi[oó]n|emissi[oó]|fecha de nacimiento|validez)\b/i
const otherField =
  /\b(?:DNI|NIE|NOMBRES?|NOM|APELLIDOS?|COGNOMS?|NACIMIENTO|EMISI[OÓ]N|EMISSI[OÓ]|VALIDEZ|NACIONALIDAD|SEXO)\b|[=;|\d]/i

function readName(text: string, label: RegExp) {
  const found = label.exec(text)
  if (!found) return null
  const value = text
    .slice(found.index + found[0].length)
    .replace(/^[\s:/]+/, '')
    .split(otherField, 1)[0]
    .trim()
  return value.length <= 110 &&
    /^[\p{L}][\p{L}'’–-]+(?: +[\p{L}][\p{L}'’–-]+){0,5}$/u.test(value)
    ? value
    : null
}

export function readIdentityDocument(text: string) {
  if (!identityLabel.test(text) || !givenNamesLabel.test(text)) return null

  const names = readName(text, givenNamesLabel)
  const surnames = readName(text, surnamesLabel)
  const numbers = new Set(
    (text.match(/\b(?:\d{8}|[XYZ]\d{7})[ \t]*[A-Z]\b/gi) ?? []).map((value) =>
      value.replace(/\s/g, '').toUpperCase(),
    ),
  )
  return {
    name: names ? [names, surnames].filter(Boolean).join(' ') : null,
    number: numbers.size === 1 ? ([...numbers][0] ?? null) : null,
  }
}

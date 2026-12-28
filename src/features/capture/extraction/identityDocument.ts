const surnamesLabel = /\bAPELLIDOS?(?:\s*\/\s*COGNOMS?)?\b/i
const givenNamesLabel = /\b(?:NOMBRES?(?:\s*\/\s*NOM)?|NOM)\b/i
const identityHeading =
  /\b(?:documento nacional de identidad|document d['’]identitat)\b/i
const documentDateLabel = /\b(?:emisi[oó]n|emissi[oó]|validez)\b/i
const identityNumberLabel = /\b(?:DNI|NIE)\b/i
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
  const hasNameLabel = givenNamesLabel.test(text)
  const hasNumberLabel = identityNumberLabel.test(text)
  if (
    !identityHeading.test(text) &&
    !(documentDateLabel.test(text) && (hasNameLabel || hasNumberLabel)) &&
    !(hasNumberLabel && hasNameLabel && surnamesLabel.test(text))
  )
    return null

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

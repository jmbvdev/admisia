import english from './english.json'

export type Language = 'es' | 'en'
export const preferenceKey = 'admisia.language.v1'

export function readLanguage(): Language {
  try {
    return localStorage.getItem(preferenceKey) === 'en' ? 'en' : 'es'
  } catch {
    return 'es'
  }
}

export function translate(language: Language, message: string) {
  // Spanish UI copy doubles as the key. User-entered text stays as supplied.
  return language === 'en' && Object.hasOwn(english, message)
    ? english[message as keyof typeof english]
    : message
}

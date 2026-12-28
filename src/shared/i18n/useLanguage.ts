import { createContext, useContext } from 'react'
import { translate, type Language } from './locale'

export const LanguageContext = createContext<{
  language: Language
  setLanguage: (language: Language) => void
} | null>(null)

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw Error('LanguageProvider is required')
  return {
    ...context,
    t: (message: string) => translate(context.language, message),
  }
}

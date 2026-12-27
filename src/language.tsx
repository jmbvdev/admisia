import type { Language } from './locale'
import { useState, useEffect, type ReactNode } from 'react'
import { preferenceKey, readLanguage } from './locale'
import { LanguageContext, useLanguage } from './useLanguage'

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(readLanguage)
  useEffect(() => {
    document.documentElement.lang = language
    document.title =
      language === 'en' ? 'admisia.ai · Admissions' : 'admisia.ai · Admisiones'
    try {
      localStorage.setItem(preferenceKey, language)
    } catch {
      // The switch still works for this session when storage is disabled.
    }
  }, [language])

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function LanguageSwitch({
  disabled,
  onChange,
}: {
  disabled: boolean
  onChange: (language: Language) => void
}) {
  const { language, setLanguage, t } = useLanguage()
  return (
    <div className="languageSwitch" role="group" aria-label={t('Idioma')}>
      {(['es', 'en'] as const).map((code) => {
        const name = code === 'es' ? 'Español' : 'English'
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={language === code}
            title={name}
            aria-label={name}
            disabled={disabled}
            onClick={() => {
              if (code !== language) {
                onChange(code)
                setLanguage(code)
              }
            }}
          >
            {code.toUpperCase()}
          </button>
        )
      })}
    </div>
  )
}

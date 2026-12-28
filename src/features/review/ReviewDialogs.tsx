import type { RefObject } from 'react'
import { Database } from 'lucide-react'
import { complete, fields, labels, type Patient } from '../../domain/admissions'
import { useLanguage } from '../../shared/i18n/useLanguage'

export function ReviewDialogs({
  editor,
  confirmation,
  row,
  selected,
  error,
  applyChanges,
  save,
}: {
  editor: RefObject<HTMLDialogElement | null>
  confirmation: RefObject<HTMLDialogElement | null>
  row?: Patient
  selected: Patient[]
  error: string
  applyChanges: (row: Patient) => void
  save: () => void
}) {
  const { t } = useLanguage()
  return (
    <>
      <dialog
        onClose={(event) => event.currentTarget.querySelector('form')?.reset()}
        ref={editor}
        aria-labelledby="editTitle"
      >
        <form
          key={JSON.stringify(row)}
          onSubmit={(event) => {
            event.preventDefault()
            if (!row) return
            const data = new FormData(event.currentTarget)
            const next = { ...row }
            for (const key of fields)
              next[key] = String(data.get(key) ?? '').trim() || null
            applyChanges(next)
            editor.current?.close()
          }}
        >
          <h2 id="editTitle">{t('Editar registro')}</h2>
          {fields.map((key) => (
            <label key={key}>
              {t(labels[key])}
              <input
                name={key}
                type={key === 'date' ? 'date' : 'text'}
                max={key === 'date' ? '9999-12-31' : undefined}
                maxLength={240}
                defaultValue={row?.[key] ?? ''}
              />
            </label>
          ))}
          <p>{t('Deja en blanco los datos pendientes de confirmar.')}</p>
          <footer>
            <button type="button" onClick={() => editor.current?.close()}>
              {t('Cancelar')}
            </button>
            <button className="primary">{t('Aplicar cambios')}</button>
          </footer>
        </form>
      </dialog>
      <dialog
        ref={confirmation}
        aria-labelledby="saveTitle"
        aria-describedby="saveDescription"
      >
        <h2 id="saveTitle">
          <Database aria-hidden="true" />
          {t('Confirmar registros (')}
          {selected.length})
        </h2>
        <p id="saveDescription">
          {t(
            'Se guardarán en este navegador. Solo se admiten datos ficticios.',
          )}
        </p>
        {selected
          .filter((row) => !complete(row))
          .map((row, i) => (
            <p key={i} className="warning">
              {row.name} {t('· Pendiente:')}{' '}
              {fields
                .filter((key) => !row[key])
                .map((key) => t(labels[key]))
                .join(', ')}
            </p>
          ))}
        {error && <p role="alert">{t(error)}</p>}
        <footer>
          <button onClick={() => confirmation.current?.close()}>
            {t('Volver')}
          </button>
          <button className="primary" onClick={save}>
            {t('Confirmar y guardar')}
          </button>
        </footer>
      </dialog>
    </>
  )
}

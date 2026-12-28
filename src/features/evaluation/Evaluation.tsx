import { useLanguage } from '../../shared/i18n/useLanguage'
import { evaluate } from '../../domain/scoring'
import { kinds, demo, reference, samples } from '../../fixtures/samples'
import { LiveEvaluation } from './LiveEvaluation'

export default function Evaluation({ ready }: { ready: boolean }) {
  const { t, language } = useLanguage()
  return (
    <section className="card report">
      <h2>{t('Ejemplos locales · Sin inferencia')}</h2>
      <p>
        {t(
          'Se comparan el nombre, la fecha, el servicio y el motivo por orden de mención. Los campos ambiguos se cuentan aparte.',
        )}
      </p>
      <div className="scroll">
        <table className="evaluationTable">
          <thead>
            <tr>
              <th scope="col">{t('Fuente')}</th>
              <th scope="col" aria-label={t('Coincidencias exactas')}>
                <span>{t('Coincidencias exactas')}</span>
                <span className="compactLabel">{t('Aciertos')}</span>
              </th>
              <th scope="col" aria-label={t('Ambiguos pendientes')}>
                <span>{t('Ambiguos pendientes')}</span>
                <span className="compactLabel">{t('Pendientes')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {kinds.map((k) => {
              const m = evaluate(reference(k, language), demo(k, language))
              return (
                <tr key={k}>
                  <td>{t(samples[k].label)}</td>
                  <td>
                    {m.exact} / {m.total}
                  </td>
                  <td>
                    {m.unknown ? m.pending + ' / ' + m.unknown : t('No aplica')}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <LiveEvaluation key={language} ready={ready} />
    </section>
  )
}

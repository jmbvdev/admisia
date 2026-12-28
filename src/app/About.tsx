import { useLanguage } from '../shared/i18n/useLanguage'
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CodeXml,
  Globe,
  Mail,
  Phone,
} from 'lucide-react'

const contacts = [
  { icon: Globe, label: 'Portfolio', href: 'https://jmbv.netlify.app/' },
  {
    icon: BriefcaseBusiness,
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/jmbv-dev',
  },
  { icon: CodeXml, label: 'GitHub', href: 'https://github.com/jmbvdev' },
  {
    icon: Mail,
    label: 'jmbv.dev@gmail.com',
    href: 'mailto:jmbv.dev@gmail.com',
  },
  { icon: Phone, label: '+34 644 098 046', href: 'tel:+34644098046' },
]

export function About() {
  const { t } = useLanguage()
  return (
    <div className="aboutLayout">
      <section className="card story" aria-labelledby="story-title">
        <img src="/favicon.svg" alt="" width="40" height="40" />
        <h2 id="story-title">{t('Por qué creé admisia.ai')}</h2>
        <p>
          {t(
            'En mi trabajo en entornos médicos vi cuánto tiempo lleva rellenar papeletas a mano, cita tras cita. Creé admisia.ai para que el médico pueda dedicar menos tiempo a copiar datos y más a atender a sus pacientes.',
          )}
        </p>
        <figure>
          <figcaption>{t('Tres formas de crear una papeleta')}</figcaption>
          <ul>
            <li>
              <strong>{t('Dicta')}</strong>{' '}
              {t('una o varias citas con el micrófono.')}
            </li>
            <li>
              <strong>{t('Sube una foto')}</strong>{' '}
              {t('de una papeleta en papel.')}
            </li>
            <li>
              <strong>{t('Escribe o pega')}</strong>{' '}
              {t('una nota con los datos de la cita.')}
            </li>
          </ul>
        </figure>
        <p>
          {t(
            'admisia.ai prepara un borrador por paciente con el nombre, la fecha, el servicio y el motivo de la consulta. Si falta algún dato, lo marca como pendiente para que puedas revisarlo antes de confirmar la cita.',
          )}
        </p>
        <p>
          <strong>
            {t('El informe se actualiza con cada cita que confirmas.')}
          </strong>{' '}
          {t(
            'En Registros puedes consultar las citas sin fecha, filtrar por servicio o estado y descargar la selección en CSV sin tener que mantener otra hoja de cálculo.',
          )}
        </p>
        <p>
          {t(
            'Puedes grabar un dictado o fotografiar una papeleta impresa y revisar los datos en tu navegador. Usa solo información ficticia.',
          )}
        </p>
      </section>
      <section className="card contact" aria-labelledby="contact-title">
        <div className="author">
          <span aria-hidden="true">JM</span>
          <div>
            <h2 id="contact-title">Juan Manuel Blanco</h2>
            <p>{t('Desarrollador frontend')}</p>
          </div>
        </div>
        <h3>{t('Contacto y redes')}</h3>
        <ul>
          {contacts.map(({ icon: Icon, label, href }) => (
            <li key={href}>
              <a href={href}>
                <Icon aria-hidden="true" />
                {label}
                {href.startsWith('https:') && (
                  <ArrowUpRight aria-hidden="true" />
                )}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

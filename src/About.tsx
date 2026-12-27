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
  { icon: BriefcaseBusiness, label: 'LinkedIn', href: 'https://www.linkedin.com/in/jmbv-dev' },
  { icon: CodeXml, label: 'GitHub', href: 'https://github.com/jmbvdev' },
  { icon: Mail, label: 'jmbv.dev@gmail.com', href: 'mailto:jmbv.dev@gmail.com' },
  { icon: Phone, label: '+34 644 098 046', href: 'tel:+34644098046' },
]

export function About() {
  return (
    <div className="aboutLayout">
      <section className="card story" aria-labelledby="story-title">
        <img src="/favicon.svg" alt="" width="40" height="40" />
        <h2 id="story-title">Por qué creé Admisia</h2>
        <p>
          Mi experiencia en entornos médicos me llevó a pensar en una tarea
          cotidiana de admisiones. ¿Cómo pasar de una nota, una papeleta o un
          dictado a un registro sin perder una corrección por el camino?
        </p>
        <figure>
          <figcaption>Del dictado de ejemplo</figcaption>
          <q>Perdón, corrijo la cita de Marta Ruiz. Es el 15 de mayo de 2026, no el 18.</q>
        </figure>
        <p>
          Diseñé Admisia para que quien registra la cita pueda ver la fecha
          propuesta junto al fragmento que la justifica. Si falta un dato,
          queda pendiente. Cada persona puede revisar y corregir el borrador
          antes de guardarlo.
        </p>
        <p>
          Desarrollé este prototipo con React y TypeScript. La versión local
          permite usar IA para transcribir y extraer datos. La demo pública
          utiliza ejemplos ficticios y está pensada para tareas administrativas.
        </p>
      </section>
      <section className="card contact" aria-labelledby="contact-title">
        <div className="author">
          <span aria-hidden="true">JM</span>
          <div>
            <h2 id="contact-title">Juan Manuel Blanco</h2>
            <p>Desarrollador frontend</p>
          </div>
        </div>
        <h3>Contacto y redes</h3>
        <ul>
          {contacts.map(({ icon: Icon, label, href }) => (
            <li key={href}>
              <a href={href}>
                <Icon aria-hidden="true" />
                {label}
                {href.startsWith('https:') && <ArrowUpRight aria-hidden="true" />}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

import type { Language } from '../../shared/i18n/locale'
import { useLanguage } from '../../shared/i18n/useLanguage'
import { peaks, englishPeaks } from './audio/wave'
import { useRef, useState, useEffect } from 'react'
import {
  AudioLines,
  StickyNote,
  ScanLine,
  Play,
  Pause,
  FileText,
} from 'lucide-react'
import { kinds, samples, samplePath, sampleText } from '../../fixtures/samples'
import { Capture } from './Capture'
import type { Entry } from './Capture'

const icons = { audio: AudioLines, slip: ScanLine, note: StickyNote }
const clock = (s: number) => '0:' + String(Math.floor(s)).padStart(2, '0')
function Player({ locale }: { locale: Language }) {
  const waveform = locale === 'en' ? englishPeaks : peaks
  const [duration, setDuration] = useState(0)
  const { t } = useLanguage()
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [speed, setSpeed] = useState(1)
  return (
    <div className="player">
      <audio
        ref={audio}
        src={'/' + samplePath('audio', locale)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button
        className="play"
        aria-label={playing ? t('Pausar') : t('Reproducir')}
        onClick={() =>
          playing ? audio.current?.pause() : audio.current?.play()
        }
      >
        {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
      <div className="track">
        <div className="wave">
          {waveform.map((height, i) => (
            <i
              key={i}
              style={{
                height: Math.min(38, 5 + height),
                opacity: i / waveform.length <= time / duration ? 1 : 0.52,
              }}
            />
          ))}
          <input
            aria-label={t('Posición del audio')}
            type="range"
            min="0"
            max={duration}
            step=".1"
            value={time}
            onChange={(e) => {
              audio.current!.currentTime = +e.target.value
              setTime(+e.target.value)
            }}
          />
        </div>
        <div className="between">
          <span>{clock(time)}</span>
          <span>{clock(Math.round(duration))}</span>
        </div>
      </div>
      <button
        aria-label={t('Velocidad de reproducción')}
        onClick={() => {
          const rate = speed === 2 ? 1 : speed + 0.5
          audio.current!.playbackRate = rate
          setSpeed(rate)
        }}
      >
        {speed}×
      </button>
    </div>
  )
}
export function SourcePanel({
  choose,
  mode,
  text,
  highlight,
  locked,
  ...entry
}: Entry & {
  choose: (k: Entry['kind']) => void
  mode: string
  text: string
  highlight: string
  locked: boolean
}) {
  const { t } = useLanguage()
  const { kind } = entry
  const locale = text === sampleText(kind, 'en') ? 'en' : 'es'
  const marker = useRef<HTMLElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    if (!marker.current || !box.current) return
    if (window.matchMedia('(min-width:881px)').matches) {
      const panel = box.current.closest('aside')
      if (!panel) return
      const rect = marker.current.getBoundingClientRect()
      const bounds = panel.getBoundingClientRect()
      const bottom = Math.min(bounds.bottom, window.innerHeight - 90)
      if (rect.bottom > bottom) panel.scrollTop += rect.bottom - bottom + 16
      else if (rect.top < bounds.top)
        panel.scrollTop += rect.top - bounds.top - 16
    }
  }, [highlight, expanded])
  const start = highlight ? text.indexOf(highlight) : -1
  const title =
    kind === 'audio'
      ? t('Transcripción')
      : kind === 'note'
        ? t('Nota original')
        : t('Papeleta de cita')
  return (
    <aside className="card">
      <h2>
        <FileText />
        {t('Fuente de entrada')}
      </h2>
      <div className="tabs">
        {kinds.map((k) => {
          const Icon = icons[k]
          return (
            <button
              key={k}
              disabled={locked}
              title={t(samples[k].action)}
              aria-pressed={kind === k}
              onClick={() => choose(k)}
            >
              <Icon aria-hidden="true" />
              {t(samples[k].label)}
            </button>
          )
        })}
      </div>
      <Capture {...entry} />
      {kind === 'audio' &&
        text === sampleText('audio', locale) &&
        !entry.input?.file &&
        !locked && <Player key={locale} locale={locale} />}
      <h3 className="sourceTitle">{title}</h3>
      <button
        className="toggleSource"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? t('Ocultar') : t('Ver')} {title.toLowerCase()}
      </button>
      <div className={'sourceText ' + (expanded ? 'expanded' : '')}>
        {kind === 'slip' && mode === 'Demo' && (
          <img
            className="slip"
            src={'/' + samplePath('slip', locale)}
            alt={text}
          />
        )}
        {(kind !== 'slip' || mode !== 'Demo' || highlight) && (
          <div ref={box} className="transcript">
            {start < 0 ? (
              text
            ) : (
              <>
                {text.slice(0, start)}
                <mark ref={marker}>{highlight}</mark>
                {text.slice(start + highlight.length)}
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}

import { Camera as CameraIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../../shared/i18n/useLanguage'

export function Camera({
  disabled,
  onPhoto,
}: {
  disabled: boolean
  onPhoto: (file: File) => void
}) {
  const { t } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const session = useRef(0)
  useEffect(() => {
    const preview = video.current!
    return () => stop(preview)
  }, [])
  function stop(preview: HTMLVideoElement) {
    session.current++
    if (preview.srcObject instanceof MediaStream)
      preview.srcObject.getTracks().forEach((track) => track.stop())
    preview.srcObject = null
  }
  async function open() {
    setReady(false)
    setError(false)
    dialog.current?.showModal()
    const id = ++session.current
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
        audio: false,
      })
      if (id !== session.current || !video.current || !dialog.current?.open) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      video.current.srcObject = stream
      await video.current.play()
      if (id === session.current) setReady(true)
    } catch {
      if (id === session.current) setError(true)
    }
  }
  async function take() {
    const preview = video.current!
    const canvas = document.createElement('canvas')
    canvas.width = preview.videoWidth
    canvas.height = preview.videoHeight
    canvas.getContext('2d')!.drawImage(preview, 0, 0)
    const id = session.current
    setReady(false)
    canvas.toBlob(
      (blob) => {
        if (id !== session.current || !dialog.current?.open) return
        if (!blob) {
          setError(true)
          return
        }
        onPhoto(new File([blob], 'capture.jpg', { type: blob.type }))
        dialog.current.close()
      },
      'image/jpeg',
      0.95,
    )
  }
  return (
    <>
      <button
        className="primary photo"
        type="button"
        disabled={disabled}
        onClick={open}
      >
        <CameraIcon />
        {t('Tomar foto')}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="cameraTitle"
        onClose={() => {
          if (video.current) stop(video.current)
        }}
      >
        <h2 id="cameraTitle">{t('Fotografiar papeleta')}</h2>
        <video
          ref={video}
          muted
          playsInline
          aria-label={t('Vista previa de la cámara')}
        />
        {error ? (
          <p role="alert">
            {t(
              'No se pudo usar la cámara. Revisa los permisos o carga una imagen.',
            )}
          </p>
        ) : (
          <p>
            {t('Encuadra la papeleta completa y comprueba que se lea bien.')}
          </p>
        )}
        <footer>
          <button type="button" onClick={() => dialog.current?.close()}>
            {t('Cancelar')}
          </button>
          <button
            type="button"
            className="primary"
            disabled={!ready}
            onClick={take}
          >
            {t('Capturar')}
          </button>
        </footer>
      </dialog>
    </>
  )
}

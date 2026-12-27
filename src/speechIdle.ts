type Network = {
  saveData?: boolean
  effectiveType?: string
  type?: string
}

export function canPreloadSpeech(connection?: Network) {
  return (
    !connection?.saveData &&
    connection?.type !== 'cellular' &&
    !['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')
  )
}

// Give rendering and interaction priority over the first model download.
export function scheduleSpeech(start: () => void, defer: () => void) {
  let timer: number | undefined
  let idle: number | undefined
  let cancelled = false
  let loaded = false

  function clear() {
    window.clearTimeout(timer)
    if (idle !== undefined) window.cancelIdleCallback(idle)
  }
  function stop() {
    cancelled = true
    clear()
    window.removeEventListener('load', afterLoad)
    document.removeEventListener('visibilitychange', schedule)
  }
  function run() {
    if (cancelled || document.hidden) return
    stop()
    const { connection } = navigator as Navigator & { connection?: Network }
    if (!navigator.onLine || !canPreloadSpeech(connection)) defer()
    else start()
  }
  function schedule() {
    clear()
    if (cancelled || !loaded || document.hidden) return
    timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        // A busy tab can postpone idle callbacks indefinitely, even after load.
        idle = window.requestIdleCallback(run, { timeout: 2000 })
      } else {
        run()
      }
    }, 1200)
  }
  async function afterLoad() {
    await document.fonts.ready
    loaded = true
    schedule()
  }

  document.addEventListener('visibilitychange', schedule)
  if (document.readyState === 'complete') void afterLoad()
  else window.addEventListener('load', afterLoad, { once: true })
  return stop
}

export function untilAbort<T>(
  work: Promise<T>,
  signal: AbortSignal,
  dispose?: (value: T) => unknown,
) {
  return new Promise<T>((resolve, reject) => {
    function abort() {
      reject(signal.reason)
    }

    if (signal.aborted) abort()
    else signal.addEventListener('abort', abort, { once: true })

    void work
      .then(
        async (value) => {
          signal.removeEventListener('abort', abort)
          if (signal.aborted) await dispose?.(value)
          else resolve(value)
        },
        (error: unknown) => {
          signal.removeEventListener('abort', abort)
          reject(error)
        },
      )
      .catch(() => {
        // Disposal of an operation that already aborted is best effort.
      })
  })
}

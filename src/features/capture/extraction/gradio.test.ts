import { afterEach, expect, test, vi } from 'vitest'
import { deferred } from '../../../tests/deferred'

const connect = vi.hoisted(() => vi.fn())
vi.mock('@gradio/client', () => ({
  Client: { connect },
  handle_file: (file: File) => file,
}))

async function setup() {
  vi.resetModules()
  vi.stubEnv('VITE_WHISPER_SPACE', 'fixture/transcription')
  vi.stubEnv('VITE_QWEN_SPACE', 'fixture/extraction')
  return (await import('./gradio')).gradio
}

afterEach(() => {
  connect.mockReset()
  vi.unstubAllEnvs()
})

test('closes a connection that opens after cancellation without sending a file', async () => {
  const gradio = await setup()
  const client = { close: vi.fn(), predict: vi.fn() }
  const connection = deferred<typeof client>()
  connect.mockReturnValue(connection.promise)
  const controller = new AbortController()
  const result = gradio.extract({
    kind: 'audio',
    file: new File(['fixture'], 'fictional.wav'),
    text: '',
    signal: controller.signal,
  })
  const cancelled = expect(result).rejects.toMatchObject({
    name: 'AbortError',
  })
  await vi.waitFor(() => expect(connect).toHaveBeenCalledOnce())
  controller.abort()
  await cancelled
  connection.resolve(client)
  await vi.waitFor(() => expect(client.close).toHaveBeenCalledOnce())
  expect(client.predict).not.toHaveBeenCalled()
})

test('does not send a late transcript to the extraction Space after cancellation', async () => {
  const gradio = await setup()
  const transcript = deferred<{ data: string[] }>()
  const close = vi.fn()
  const predict = vi.fn(() => transcript.promise)
  connect.mockResolvedValue({ predict, close })
  const controller = new AbortController()
  const result = gradio.extract({
    kind: 'audio',
    file: new File(['fixture'], 'fictional.wav'),
    text: '',
    signal: controller.signal,
  })
  const cancelled = expect(result).rejects.toMatchObject({
    name: 'AbortError',
  })
  await vi.waitFor(() => expect(predict).toHaveBeenCalledOnce())
  controller.abort()
  await cancelled
  transcript.resolve({ data: ['Fictional appointment'] })
  await transcript.promise
  expect(close).toHaveBeenCalledOnce()
  expect(connect).toHaveBeenCalledExactlyOnceWith('fixture/transcription')
})

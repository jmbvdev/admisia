import { test, expect } from 'vitest'
import { SpeechSegments } from './dictation'
import { encodeWave } from './waveform'

test('partial previews never consume the pending audio', () => {
  const parts = new SpeechSegments()
  const frame = new Float32Array(1600).fill(0.1)
  for (let i = 0; i < 60; i++) parts.push(frame)
  expect(parts.snapshot()?.length).toBe(96000)
  parts.push(frame)
  expect(parts.flush()?.length).toBe(97600)
  expect(parts.flush()).toBeUndefined()
})
test('keeps speech together and commits on a pause', () => {
  const parts = new SpeechSegments()
  for (let i = 0; i < 121; i++)
    expect(parts.push(new Float32Array(1600).fill(0.1))).toBeUndefined()
  const silence = new Float32Array(1600)
  parts.push(silence)
  parts.push(silence)
  expect(parts.push(silence)?.length).toBe(124 * 1600)
  parts.push(silence)
  expect(parts.flush()).toBeUndefined()
})
test('encodes clipped mono samples as 16 kHz PCM', () => {
  const bytes = new DataView(encodeWave(new Float32Array([2, -2])))
  expect(bytes.getUint32(24, true)).toBe(16000)
  expect(bytes.getUint32(40, true)).toBe(4)
  expect(bytes.getInt16(44, true)).toBe(32767)
  expect(bytes.getInt16(46, true)).toBe(-32767)
})

test('browser previews require speech and refresh only after new voiced samples', () => {
  const segments = new SpeechSegments(6)
  const quiet = new Float32Array(1600)
  const voice = new Float32Array(1600).fill(0.1)
  for (let i = 0; i < 30; i++) segments.push(quiet)
  expect(segments.browserPreview()).toBeUndefined()
  for (let i = 0; i < 5; i++) segments.push(voice)
  expect(segments.browserPreview()).toHaveLength(35 * 1600)
  segments.push(quiet)
  expect(segments.browserPreview()).toBeUndefined()
  expect(segments.flush()).toHaveLength(36 * 1600)
})
test('browser preview can start with 1.2 seconds without changing local pause segmentation', () => {
  const segments = new SpeechSegments(6)
  const voice = new Float32Array(1600).fill(0.1)
  for (let i = 0; i < 11; i++) segments.push(voice)
  expect(segments.browserPreview()).toBeUndefined()
  segments.push(voice)
  expect(segments.browserPreview()).toHaveLength(19200)
})

export function encodeWave(data: Float32Array) {
  const bytes = new ArrayBuffer(44 + data.length * 2)
  const view = new DataView(bytes)
  function label(offset: number, value: string) {
    new Uint8Array(bytes, offset, value.length).set(
      new TextEncoder().encode(value),
    )
  }
  label(0, 'RIFF')
  view.setUint32(4, bytes.byteLength - 8, true)
  label(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 16000, true)
  view.setUint32(28, 32000, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  label(36, 'data')
  view.setUint32(40, data.length * 2, true)
  data.forEach((v, i) =>
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(v, 1)) * 32767, true),
  )
  return bytes
}

export async function audioSamples(file: File) {
  const context = new OfflineAudioContext(1, 1, 16000)
  const buffer = await context.decodeAudioData(await file.arrayBuffer())
  if (buffer.duration > 180) throw Error('duration')
  const data = buffer.getChannelData(0)
  return data
}

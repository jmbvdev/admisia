// Transfer short mono buffers without monitoring the microphone through speakers.
class DictationProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.block = new Float32Array(1600)
    this.used = 0
    this.stopped = false
    this.port.onmessage = () => {
      this.stopped = true
      if (this.used) this.port.postMessage(this.block.slice(0, this.used))
      this.port.postMessage(null)
    }
  }
  process(inputs) {
    if (this.stopped) return false
    const input = inputs[0]?.[0]
    if (input)
      for (const sample of input) {
        this.block[this.used++] = sample
        if (this.used === this.block.length) {
          this.port.postMessage(this.block, [this.block.buffer])
          this.block = new Float32Array(1600)
          this.used = 0
        }
      }
    return true
  }
}
registerProcessor('dictation', DictationProcessor)

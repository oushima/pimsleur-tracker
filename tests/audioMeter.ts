// Route the app's final mix through a real analyser and then silence the
// speaker. No browser audio API is replaced in the shipped app.
export function installAudioMeter() {
  const output = { peak: 0, frames: 0, connections: 0, state: 'idle' }
  Object.assign(window, { cueOutput: output })
  const connect = AudioNode.prototype.connect
  AudioNode.prototype.connect = new Proxy(connect, {
    apply(original, source: AudioNode, args: unknown[]) {
      const ctx = source.context
      if (args[0] !== ctx.destination) return Reflect.apply(original, source, args)
      const meter = ctx.createAnalyser()
      meter.fftSize = 16384
      const samples = new Float32Array(meter.fftSize)
      const silence = ctx.createGain()
      silence.gain.value = 0
      Reflect.apply(original, source, [meter])
      Reflect.apply(original, meter, [silence])
      Reflect.apply(original, silence, [ctx.destination])
      output.connections++
      let frame = 0
      let consumed = 0
      function sample() {
        output.state = ctx.state
        const end = Math.round(ctx.currentTime * ctx.sampleRate)
        // KEEP: an analyser retains the previous cue through suspension. Only
        // new frames belong to this reading. The descending level test guards it.
        const count = Math.min(samples.length, end - consumed)
        if (count > 0) {
          meter.getFloatTimeDomainData(samples)
          for (let i = samples.length - count; i < samples.length; i++) {
            output.peak = Math.max(output.peak, Math.abs(samples[i]!))
          }
          output.frames += count
          consumed = end
        }
        if (ctx.state === 'running') frame = requestAnimationFrame(sample)
      }
      ctx.addEventListener('statechange', () => {
        cancelAnimationFrame(frame)
        sample()
      })
      sample()
      return ctx.destination
    },
  })
  // Keep any accidental media-element fallback silent, even on iOS.
  HTMLMediaElement.prototype.play = new Proxy(HTMLMediaElement.prototype.play, {
    apply(original, media: HTMLMediaElement, args: unknown[]) {
      media.muted = true
      return Reflect.apply(original, media, args)
    },
  })
}
declare global {
  interface Window {
    cueOutput: { peak: number; frames: number; connections: number; state: string }
  }
}

import type { Mark } from './lesson.ts'
// KEEP: Edge cancelled separate sound requests on reload. Both cues must work
// after the page loads without another request (the offline sound test).
import hit from '../assets/audio/positive-2.mp3?inline'
import miss from '../assets/audio/negative-2.mp3?inline'

const samples = { correct: hit, missed: miss }

function createOutput(volume: number) {
  const context = new AudioContext()
  // KEEP: scale the decoded samples before iPhone Safari's output. A media
  // element's volume readback isn't proof. The cue tests measure the signal.
  const level = context.createGain()
  level.gain.value = volume / 100
  level.connect(context.destination)
  return { context, level }
}

export function createCuePlayer() {
  let output: ReturnType<typeof createOutput> | undefined
  const buffers: Partial<Record<Mark, Promise<AudioBuffer>>> = {}
  const voices = new Map<Mark, AudioBufferSourceNode>()

  function setVolume(percent: number) {
    if (!output) return
    const { context, level } = output
    const now = context.currentTime
    level.gain.cancelScheduledValues(now)
    if (voices.size) level.gain.setTargetAtTime(percent / 100, now, 0.005)
    else level.gain.setValueAtTime(percent / 100, now)
  }

  function close() {
    if (!output) return
    const { context, level } = output
    output = undefined
    voices.clear()
    level.disconnect()
    if (context.state !== 'closed') void context.close()
  }

  async function play(mark: Mark, volume: number) {
    if (!volume) return
    // Start or resume inside the user gesture, before awaiting the first decode.
    const { context, level } = (output ??= createOutput(volume))
    const previous = voices.get(mark)
    if (previous?.buffer) previous.stop()
    const voice = context.createBufferSource()
    voices.set(mark, voice)
    try {
      const ready = context.resume()
      const decoded = (buffers[mark] ??= fetch(samples[mark])
        .then((r) => r.arrayBuffer())
        .then((bytes) => context.decodeAudioData(bytes)))
      const [, buffer] = await Promise.all([ready, decoded])
      if (voices.get(mark) !== voice) return
      voice.buffer = buffer
      voice.connect(level)
      voice.onended = () => {
        voice.disconnect()
        if (voices.get(mark) !== voice) return
        voices.delete(mark)
        if (!voices.size && context.state === 'running') void context.suspend()
      }
      voice.start()
    } catch (error) {
      if (voices.get(mark) !== voice) return
      delete buffers[mark]
      close()
      throw error
    }
  }
  return { play, setVolume, close }
}

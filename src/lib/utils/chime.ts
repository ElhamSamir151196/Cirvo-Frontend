let context: AudioContext | null = null

/** A soft two-note sound. Silent where the browser doesn't allow or support it. */
export function chime() {
  if (typeof AudioContext === 'undefined') return
  try {
    context ??= new AudioContext()
    void context.resume().catch(() => {})
    for (const [index, frequency] of [660, 880].entries()) {
      const start = context.currentTime + index * 0.16
      const gain = context.createGain()
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.08, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45)
      const note = context.createOscillator()
      note.frequency.value = frequency
      note.connect(gain).connect(context.destination)
      note.start(start)
      note.stop(start + 0.5)
    }
  } catch {
    // The request is on screen anyway.
  }
}

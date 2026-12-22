import { initials } from '@/components/ui/avatarTone'
import type { ParticipantView, TrackLike } from '@/features/office/media/MediaSession'
import { contain, cover, HEIGHT, layout, WIDTH, type Rect } from './layout'

/** VP8 is the lightest to encode while the meeting itself runs; Safari only makes MP4. */
const FORMATS = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
const FRAMES_PER_SECOND = 15
const VIDEO_BITS = 1_500_000
const AUDIO_BITS = 96_000
/** A part is stored this often: at most this much is lost in a crash. */
const PART_MS = 2_000

/** The format this browser can record in; null when it can't. */
export function recordingFormat(): string | null {
  if (typeof MediaRecorder === 'undefined' || typeof AudioContext === 'undefined' || !('captureStream' in HTMLCanvasElement.prototype) || typeof indexedDB === 'undefined') return null
  return FORMATS.find((format) => MediaRecorder.isTypeSupported(format)) ?? null
}

export interface RoomRecorderOptions {
  mimeType: string
  /** Who is in the conversation right now, with their tracks. */
  participants: () => ParticipantView[]
  /** Your own sound (it isn't played back to you, so it isn't in `participants`). */
  ownAudio: () => TrackLike[]
  onPart: (part: Blob) => void
  onError: () => void
}

/**
 * Makes one video of the whole conversation in the browser: cameras or the shared screen drawn on a canvas,
 * and everyone's sound mixed together.
 */
export class RoomRecorder {
  private readonly options: RoomRecorderOptions
  private readonly canvas = document.createElement('canvas')
  private readonly context: CanvasRenderingContext2D
  private readonly audio = new AudioContext()
  private readonly mix = this.audio.createMediaStreamDestination()
  private readonly sounds = new Map<string, MediaStreamAudioSourceNode>()
  private readonly videos = new Map<string, HTMLVideoElement>()
  private recorder: MediaRecorder | null = null
  private ticker: Worker | null = null
  private frame = 0

  constructor(options: RoomRecorderOptions) {
    this.options = options
    this.canvas.width = WIDTH
    this.canvas.height = HEIGHT
    this.context = this.canvas.getContext('2d', { alpha: false })!
  }

  async start() {
    await this.audio.resume()
    this.draw()

    const picture = this.canvas.captureStream(FRAMES_PER_SECOND)
    const stream = new MediaStream([...picture.getVideoTracks(), ...this.mix.stream.getAudioTracks()])
    this.recorder = new MediaRecorder(stream, { mimeType: this.options.mimeType, videoBitsPerSecond: VIDEO_BITS, audioBitsPerSecond: AUDIO_BITS })
    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.options.onPart(event.data)
    }
    this.recorder.onerror = () => this.options.onError()

    this.ticker = new Worker(new URL('./ticker.worker.ts', import.meta.url), { type: 'module' })
    this.ticker.onmessage = () => this.draw()
    this.ticker.postMessage(1000 / FRAMES_PER_SECOND)
    this.recorder.start(PART_MS)
  }

  /** Resolves once the last part was handed over. */
  async stop() {
    const recorder = this.recorder
    if (recorder && recorder.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        recorder.onstop = () => resolve()
        recorder.stop()
      })
    }
    this.ticker?.terminate()
    recorder?.stream.getTracks().forEach((track) => track.stop())
    this.videos.forEach((video) => (video.srcObject = null))
    this.videos.clear()
    this.sounds.forEach((source) => source.disconnect())
    this.sounds.clear()
    await this.audio.close().catch(() => {})
  }

  // --- Sound ---------------------------------------------------------------------------------------

  private syncSound(participants: ParticipantView[]) {
    const tracks = [...participants.flatMap((participant) => participant.audio), ...this.options.ownAudio()]
      .map((track) => track.mediaStreamTrack)
      .filter((track): track is MediaStreamTrack => !!track && track.readyState === 'live')
    const wanted = new Set(tracks.map((track) => track.id))

    for (const [id, source] of this.sounds) {
      if (wanted.has(id)) continue
      source.disconnect()
      this.sounds.delete(id)
    }
    for (const track of tracks) {
      if (this.sounds.has(track.id)) continue
      const source = this.audio.createMediaStreamSource(new MediaStream([track]))
      source.connect(this.mix)
      this.sounds.set(track.id, source)
    }
  }

  // --- Picture -------------------------------------------------------------------------------------

  private draw() {
    const participants = this.options.participants()
    // Tracks come and go a few times an hour: checking twice a second is enough.
    if (this.frame++ % Math.round(FRAMES_PER_SECOND / 2) === 0) this.syncSound(participants)

    const presenter = participants.find((participant) => participant.screen)
    // When not everyone fits: people who speak or show their camera first.
    const people = participants.toSorted((a, b) => Number(b.speaking) - Number(a.speaking) || Number(!!b.camera) - Number(!!a.camera))
    const visible = layout(people.length, !!presenter)
    const shown = people.slice(0, visible.tiles.length)
    // Keep everyone in the same place while all of them fit.
    const ordered = shown.length === participants.length ? participants : shown

    const { context } = this
    context.fillStyle = '#17123a'
    context.fillRect(0, 0, WIDTH, HEIGHT)

    const used = new Set<string>()
    if (presenter?.screen && visible.screen) {
      const video = this.video(presenter.screen, used)
      if (video) {
        const at = contain(video.videoWidth, video.videoHeight, visible.screen)
        context.drawImage(video, at.x, at.y, at.width, at.height)
      }
      this.label(presenter.name, visible.screen)
    }
    ordered.forEach((person, index) => this.tile(person, visible.tiles[index]!, used))

    for (const [id, video] of this.videos) {
      if (used.has(id)) continue
      video.srcObject = null
      this.videos.delete(id)
    }
  }

  private tile(person: ParticipantView, at: Rect, used: Set<string>) {
    const { context } = this
    context.save()
    context.beginPath()
    context.roundRect(at.x, at.y, at.width, at.height, 12)
    context.fillStyle = '#1e293b'
    context.fill()
    context.clip()
    const video = person.camera ? this.video(person.camera, used) : null
    if (video) {
      const from = cover(video.videoWidth, video.videoHeight, at)
      context.drawImage(video, from.x, from.y, from.width, from.height, at.x, at.y, at.width, at.height)
    } else {
      const radius = Math.min(at.width, at.height) / 5
      context.beginPath()
      context.arc(at.x + at.width / 2, at.y + at.height / 2, radius, 0, 2 * Math.PI)
      context.fillStyle = '#6d5df6'
      context.fill()
      this.text(initials(person.name), at.x + at.width / 2, at.y + at.height / 2, radius * 0.8)
    }
    context.restore()

    this.label(person.name, at)
    if (person.speaking) {
      context.strokeStyle = '#4ade80'
      context.lineWidth = 4
      context.beginPath()
      context.roundRect(at.x, at.y, at.width, at.height, 12)
      context.stroke()
    }
  }

  private label(name: string, at: Rect) {
    const { context } = this
    context.font = '500 16px system-ui, sans-serif'
    const width = Math.min(context.measureText(name).width + 20, at.width - 16)
    context.fillStyle = 'rgba(15, 23, 42, 0.75)'
    context.beginPath()
    context.roundRect(at.x + 8, at.y + at.height - 36, width, 28, 6)
    context.fill()
    context.fillStyle = '#ffffff'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(name, at.x + 8 + width / 2, at.y + at.height - 21, width - 12)
  }

  private text(value: string, x: number, y: number, size: number) {
    const { context } = this
    context.font = `600 ${Math.round(size)}px system-ui, sans-serif`
    context.fillStyle = '#ffffff'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(value, x, y)
  }

  /** The playing picture of a track; null until its first frame is there. */
  private video(track: TrackLike, used: Set<string>): HTMLVideoElement | null {
    const media = track.mediaStreamTrack
    if (!media) return null
    used.add(media.id)

    let video = this.videos.get(media.id)
    if (!video) {
      video = document.createElement('video')
      video.muted = true
      video.playsInline = true
      video.srcObject = new MediaStream([media])
      void video.play().catch(() => {})
      this.videos.set(media.id, video)
    }
    return video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0 ? video : null
  }
}

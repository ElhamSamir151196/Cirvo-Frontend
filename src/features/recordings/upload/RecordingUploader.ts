import { ApiError } from '@/lib/api/client'
import type { RecordingsApi, UploadProgress } from '../api/recordingsApi'
import type { RecordingStore, StoredRecording } from '../storage/recordingStore'

/** Google takes parts in multiples of 256 KB (the last one can be any size). */
export const PART_UNIT = 256 * 1024
/** While the meeting goes on, small parts; afterwards bigger ones. */
const LIVE_PART = 4 * PART_UNIT
const MAX_PART = 32 * PART_UNIT
export const MAX_ATTEMPTS = 5
const BACKOFF_MS = [5_000, 15_000, 30_000, 60_000]
/** How often to look again whether a Drive was connected. */
const WAIT_FOR_DRIVE_MS = 60_000
const REPORT_EVERY_MS = 5_000
/** While recording, only so the API knows this computer is still here. */
const REPORT_LIVE_MS = 60_000

export interface UploadView {
  id: string
  title: string
  organization: string
  /** `recording`: the meeting is still going on. `pending`: waiting for a connected Drive, or about to start. */
  status: 'recording' | 'pending' | 'uploading' | 'retrying' | 'failed'
  uploaded: number
  size: number
  /** Which try comes next, while `retrying`. */
  attempt: number
  /** When the next try starts (ms). */
  nextAt: number | null
  error: string | null
}

export interface PartResult {
  status: number
  /** Bytes Drive has, when it says so. */
  uploaded: number | null
  reason: string | null
}

export interface RecordingUploaderOptions {
  store: RecordingStore
  api: Pick<RecordingsApi, 'finish' | 'progress' | 'upload'>
  /** Sends bytes `from`… of the file; `total` once the file is complete. */
  sendPart?: (url: string, part: Blob, from: number, total: number | null) => Promise<PartResult>
  /** Runs `work` unless another tab is already doing it. */
  exclusive?: (name: string, work: () => Promise<void>) => Promise<void>
}

type Outcome = 'done' | 'wait-for-drive' | 'failed' | 'signed-out' | 'empty'

/** Sends one part to Google Drive's upload URL (the URL itself is the permission: no token). */
export const sendPartToDrive: NonNullable<RecordingUploaderOptions['sendPart']> = async (url, part, from, total) => {
  const range = part.size === 0 ? `bytes */${total ?? '*'}` : `bytes ${from}-${from + part.size - 1}/${total ?? '*'}`
  const response = await fetch(url, { method: 'PUT', headers: { 'Content-Range': range }, body: part.size === 0 ? undefined : part })
  const kept = /-(\d+)$/.exec(response.headers.get('Range') ?? '')
  const problem = response.status >= 400 ? ((await response.json().catch(() => null)) as { error?: { errors?: { reason?: string }[] } } | null) : null

  return { status: response.status, uploaded: kept ? Number(kept[1]) + 1 : null, reason: problem?.error?.errors?.[0]?.reason ?? null }
}

const withLock: NonNullable<RecordingUploaderOptions['exclusive']> = async (name, work) => {
  if (!('locks' in navigator)) return work()
  await navigator.locks.request(name, { ifAvailable: true }, (lock) => (lock ? work() : undefined))
}

/**
 * Sends recordings from this browser to the organization's Google Drive, already while the meeting goes on.
 * One loop per recording: it asks the API where the upload stands, sends the next part, and starts over
 * after any problem, so nothing is lost or uploaded twice. The file is deleted here only when the API
 * confirmed Drive has it. Framework-free (React reads it with useSyncExternalStore).
 */
export class RecordingUploader {
  private state: ReadonlyMap<string, UploadView> = new Map()
  private readonly listeners = new Set<() => void>()
  private readonly options: Required<RecordingUploaderOptions>
  private readonly running = new Set<string>()
  /** Recordings being made in this tab right now. */
  private readonly live = new Set<string>()
  private readonly sleepers = new Map<string, { wake: () => void; forData: boolean }>()
  /** Woken while not asleep: the next sleep is skipped. */
  private readonly awake = new Set<string>()
  private userId: string | null = null
  private readonly lastReport = new Map<string, number>()

  constructor(options: RecordingUploaderOptions) {
    this.options = { sendPart: sendPartToDrive, exclusive: withLock, ...options }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState = () => this.state

  /** Something would be lost (the meeting) or stop (an upload) if this page closed now. */
  get busy() {
    return [...this.state.values()].some((view) => view.status !== 'failed' && view.status !== 'pending')
  }

  // --- From the recorder ---------------------------------------------------------------------------

  async begin(recording: StoredRecording) {
    this.userId = recording.userId
    await this.options.store.create(recording)
    this.live.add(recording.id)
    this.run(recording.id)
  }

  async append(id: string, data: ArrayBuffer) {
    await this.options.store.append(id, data)
    const sleeper = this.sleepers.get(id)
    if (sleeper?.forData) sleeper.wake()
  }

  async end(id: string, durationSeconds: number, participantIds: string[]) {
    await this.options.store.update(id, { durationSeconds, participantIds })
    this.live.delete(id)
    this.wake(id)
    this.run(id)
  }

  // --- From the app --------------------------------------------------------------------------------

  /** Picks up what this user still has on this computer (the page was closed, the browser crashed…). */
  async resume(userId: string) {
    this.userId = userId
    // Recordings of whoever was signed in here before stop.
    for (const id of this.running) this.wake(id)
    const recordings = await this.options.store.list(userId).catch(() => [])
    for (const recording of recordings) this.run(recording.id)
  }

  /** "Retry upload", or a Drive was just connected. */
  retry(id?: string) {
    for (const key of id ? [id] : [...this.state.keys()]) {
      const view = this.state.get(key)
      if (!view) continue
      if (this.running.has(key)) this.wake(key)
      else this.run(key)
    }
  }

  /** The whole recording as a file, to keep a copy or when there is no Drive. */
  async file(id: string): Promise<{ blob: Blob; name: string } | null> {
    const recording = await this.options.store.get(id)
    if (!recording) return null
    const parts: Blob[] = []
    for (let at = 0; at < recording.size; at += MAX_PART) parts.push(await this.options.store.read(id, at, Math.min(at + MAX_PART, recording.size)))
    const extension = recording.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'
    const day = new Date(recording.startedAt).toISOString().slice(0, 10)
    return { blob: new Blob(parts, { type: recording.mimeType }), name: `${recording.title.replace(/[\\/:*?"<>|\s]+/g, ' ').trim()} ${day}.${extension}` }
  }

  // --- The loop ------------------------------------------------------------------------------------

  private run(id: string) {
    if (this.running.has(id)) return
    this.running.add(id)
    void this.options
      .exclusive(`cirvo-recording:${id}`, () => this.loop(id))
      .catch(() => this.show(id, { status: 'failed', error: 'storage' }))
      .finally(() => {
        this.running.delete(id)
        this.sleepers.delete(id)
        this.awake.delete(id)
      })
  }

  private async loop(id: string) {
    let attempt = 0

    for (;;) {
      const recording = await this.options.store.get(id)
      if (!recording || recording.userId !== this.userId) return this.hide(id)
      await this.closeInterrupted(recording)
      this.show(id, { title: recording.title, organization: recording.organization, size: recording.size, status: this.live.has(id) ? 'recording' : 'uploading', nextAt: null, error: null })

      let outcome: Outcome
      try {
        outcome = await this.upload(id, () => {
          attempt = 0
        })
      } catch (error) {
        attempt += 1
        const code = error instanceof ApiError ? error.code : 'network_error'
        // The meeting matters more: keep recording, and count tries only afterwards.
        const live = this.live.has(id)
        if (attempt >= MAX_ATTEMPTS && !live) {
          this.fail(recording, code)
          await this.sleep(id)
          attempt = 0
          continue
        }
        const delay = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length) - 1]!
        this.show(id, live ? {} : { status: 'retrying', attempt: attempt + 1, nextAt: Date.now() + delay, error: code })
        if (!live) this.report(recording, { status: 'retrying', error: code })
        await this.sleep(id, delay)
        continue
      }

      if (outcome === 'done' || outcome === 'empty') {
        await this.options.store.remove(id)
        return this.hide(id)
      }
      if (outcome === 'signed-out') return this.hide(id)
      // Waiting for a Drive looks again by itself; a failure waits for "Retry upload".
      await this.sleep(id, outcome === 'wait-for-drive' || this.live.has(id) ? WAIT_FOR_DRIVE_MS : undefined)
      attempt = 0
    }
  }

  /** Uploads until the file is in Drive. Throws on problems worth another try. */
  private async upload(id: string, progressed: () => void): Promise<Outcome> {
    let recording = (await this.options.store.get(id))!
    let url: string | null = null
    let uploaded = 0

    /** Asks the API where the upload stands; null = go on. */
    const locate = async (): Promise<Outcome | null> => {
      try {
        const target = await this.options.api.upload(recording.organization, id)
        if (target.status === 'uploaded') return 'done'
        url = target.upload_url
        uploaded = target.uploaded_bytes
        this.show(id, { uploaded })
        return null
      } catch (error) {
        return this.refused(recording, error)
      }
    }

    if (recording.durationSeconds !== null) {
      const refused = await this.reportEnd(recording)
      if (refused) return refused
      if (recording.size === 0) {
        this.fail(recording, 'empty')
        return 'empty'
      }
    }
    const outcome = await locate()
    if (outcome) return outcome

    for (;;) {
      recording = (await this.options.store.get(id))!
      const ended = recording.durationSeconds !== null
      if (ended && !recording.reported) {
        const refused = await this.reportEnd(recording)
        if (refused) return refused
        continue
      }
      this.show(id, { size: recording.size, status: ended ? 'uploading' : 'recording' })

      // Until it ended, always keep something back: the last part has to say how big the file is.
      const available = ended ? recording.size - uploaded : Math.floor(Math.max(0, recording.size - uploaded - 1) / PART_UNIT) * PART_UNIT
      if (!ended && available < LIVE_PART) {
        this.report(recording, { uploaded_bytes: uploaded }, REPORT_LIVE_MS)
        await this.sleep(id, REPORT_LIVE_MS, true)
        continue
      }

      const to = uploaded + Math.min(available, MAX_PART)
      const part = await this.options.store.read(id, uploaded, to)
      const answer = await this.options.sendPart(url!, part, uploaded, ended && to === recording.size ? recording.size : null)

      if (answer.status === 200 || answer.status === 201 || (answer.status === 308 && answer.uploaded === null)) {
        // Finished, or the browser can't see how much arrived: the API asks Drive.
        const before = uploaded
        const next = await locate()
        if (next) return next
        if (answer.status !== 308 || uploaded <= before) throw new Error('Drive did not keep this part')
      } else if (answer.status === 308) {
        uploaded = answer.uploaded!
      } else if (answer.reason === 'storageQuotaExceeded') {
        return this.fail(recording, 'drive_full')
      } else {
        throw new Error(`Drive answered ${answer.status}`)
      }

      progressed()
      this.show(id, { uploaded, attempt: 0 })
      this.report(recording, { uploaded_bytes: uploaded, ...(ended && { status: 'uploading' as const }) }, REPORT_EVERY_MS)
    }
  }

  private async reportEnd(recording: StoredRecording): Promise<Outcome | null> {
    if (recording.reported) return null
    try {
      await this.options.api.finish(recording.organization, recording.id, {
        duration_seconds: recording.durationSeconds ?? 0,
        size_bytes: recording.size,
        participant_ids: recording.participantIds,
      })
    } catch (error) {
      return this.refused(recording, error)
    }
    await this.options.store.update(recording.id, { reported: true })
    return null
  }

  /** Answers of the API that another try right away won't change; anything else is thrown again. */
  private refused(recording: StoredRecording, error: unknown): Outcome {
    if (!(error instanceof ApiError)) throw error
    if (error.status === 401) return 'signed-out'
    if (error.code === 'drive_not_connected' || error.code === 'drive_revoked') {
      if (!this.live.has(recording.id)) this.show(recording.id, { status: 'pending', error: error.code })
      return 'wait-for-drive'
    }
    if (error.status === 0 || error.status === 429 || error.status >= 500) throw error
    // The API marked it itself when Drive refused.
    if (!this.live.has(recording.id)) this.show(recording.id, { status: 'failed', error: error.code })
    return 'failed'
  }

  private fail(recording: StoredRecording, code: string): Outcome {
    if (this.live.has(recording.id)) return 'failed'
    this.show(recording.id, { status: 'failed', error: code, nextAt: null })
    this.report(recording, { status: 'failed', error: code })
    return 'failed'
  }

  /** The tab that was recording is gone: the recording ended with the last part it stored. */
  private async closeInterrupted(recording: StoredRecording) {
    if (recording.durationSeconds !== null || this.live.has(recording.id)) return
    await this.options.store.update(recording.id, { durationSeconds: Math.max(0, Math.round((recording.updatedAt - recording.startedAt) / 1000)) })
  }

  private report(recording: StoredRecording, progress: Partial<UploadProgress>, every = 0) {
    const now = Date.now()
    if (every > 0 && now - (this.lastReport.get(recording.id) ?? 0) < every) return
    this.lastReport.set(recording.id, now)
    // Only for the Recordings page of others: the upload doesn't depend on it.
    this.options.api
      .progress(recording.organization, recording.id, { uploaded_bytes: this.state.get(recording.id)?.uploaded ?? 0, ...progress })
      .catch(() => {})
  }

  /** Until `wake`, or `ms` passed; `forData`: also when the recorder stored another part. */
  private sleep(id: string, ms?: number, forData = false) {
    if (this.awake.delete(id)) return Promise.resolve()
    return new Promise<void>((resolve) => {
      const timer = ms === undefined ? undefined : setTimeout(() => wake(), ms)
      const wake = () => {
        clearTimeout(timer)
        this.sleepers.delete(id)
        resolve()
      }
      this.sleepers.set(id, { wake, forData })
    })
  }

  private wake(id: string) {
    const sleeper = this.sleepers.get(id)
    if (sleeper) sleeper.wake()
    else if (this.running.has(id)) this.awake.add(id)
  }

  private show(id: string, patch: Partial<UploadView>) {
    const current = this.state.get(id) ?? { id, title: '', organization: '', status: 'pending', uploaded: 0, size: 0, attempt: 0, nextAt: null, error: null }
    this.publish(new Map(this.state).set(id, { ...current, ...patch }))
  }

  private hide(id: string) {
    const next = new Map(this.state)
    next.delete(id)
    this.publish(next)
  }

  private publish(state: ReadonlyMap<string, UploadView>) {
    this.state = state
    this.listeners.forEach((listener) => listener())
  }
}

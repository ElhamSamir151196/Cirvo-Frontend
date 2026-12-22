import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api/client'
import type { RecordingStore, StoredRecording } from '../storage/recordingStore'
import type { UploadTarget } from '../types'
import { PART_UNIT, RecordingUploader, type PartResult } from './RecordingUploader'

/** The browser database, in memory. */
class MemoryStore implements RecordingStore {
  recordings = new Map<string, StoredRecording>()
  data = new Map<string, number[]>()

  async list(userId: string) {
    return [...this.recordings.values()].filter((recording) => recording.userId === userId)
  }
  async get(id: string) {
    return this.recordings.get(id) ?? null
  }
  async create(recording: StoredRecording) {
    this.recordings.set(recording.id, recording)
  }
  async update(id: string, patch: Partial<StoredRecording>) {
    this.recordings.set(id, { ...this.recordings.get(id)!, ...patch })
  }
  async append(id: string, data: ArrayBuffer) {
    const recording = this.recordings.get(id)!
    this.recordings.set(id, { ...recording, size: recording.size + data.byteLength })
  }
  async read(_id: string, from: number, to: number) {
    return new Blob([new Uint8Array(to - from)])
  }
  async remove(id: string) {
    this.recordings.delete(id)
  }
}

/** Google Drive and our API together: keeps count of what arrived. */
class FakeDrive {
  received = 0
  total: number | null = null
  sessions = 0
  parts: { from: number; size: number; total: number | null }[] = []
  finished: { duration_seconds: number; size_bytes: number; participant_ids: string[] }[] = []
  reports: { status?: string; error?: string | null; uploaded_bytes: number }[] = []
  organizations = new Set<string>()
  refuse: Error | null = null
  answer: ((from: number) => PartResult | Error | null) | null = null

  get complete() {
    return this.total !== null && this.received === this.total
  }

  api = {
    upload: async (organization: string): Promise<UploadTarget> => {
      this.organizations.add(organization)
      if (this.refuse) throw this.refuse
      if (this.complete) return { status: 'uploaded', upload_url: null, uploaded_bytes: this.received }
      if (this.sessions === 0) this.sessions = 1
      return { status: 'uploading', upload_url: `https://drive.test/${this.sessions}`, uploaded_bytes: this.received }
    },
    finish: async (_organization: string, _id: string, input: FakeDrive['finished'][number]) => void this.finished.push(input),
    progress: async (_organization: string, _id: string, input: FakeDrive['reports'][number]) => void this.reports.push(input),
  }

  sendPart = async (_url: string, part: Blob, from: number, total: number | null): Promise<PartResult> => {
    const special = this.answer?.(from)
    if (special instanceof Error) throw special
    if (special) return special
    expect(from).toBe(this.received)
    this.parts.push({ from, size: part.size, total })
    this.received += part.size
    this.total = total
    return this.complete ? { status: 200, uploaded: null, reason: null } : { status: 308, uploaded: this.received, reason: null }
  }
}

const recording = (overrides: Partial<StoredRecording> = {}): StoredRecording => ({
  id: 'rec-1', organization: 'acme', userId: 'u1', title: 'Stand-up', mimeType: 'video/webm', startedAt: 1_000, updatedAt: 61_000, size: 0, participantIds: ['u1'], durationSeconds: null, reported: false, ...overrides,
})
const settle = () => vi.advanceTimersByTimeAsync(0)

describe('RecordingUploader', () => {
  let store: MemoryStore
  let drive: FakeDrive
  let uploader: RecordingUploader

  beforeEach(() => {
    vi.useFakeTimers()
    store = new MemoryStore()
    drive = new FakeDrive()
    uploader = new RecordingUploader({ store, api: drive.api, sendPart: drive.sendPart, exclusive: (_name, work) => work() })
  })
  afterEach(() => vi.useRealTimers())

  it('uploads while recording, in parts Google accepts, and finishes with the total size', async () => {
    await uploader.begin(recording())
    await settle()
    expect(uploader.getState().get('rec-1')).toMatchObject({ title: 'Stand-up', status: 'recording' })
    expect(uploader.busy).toBe(true)

    await uploader.append('rec-1', new ArrayBuffer(4 * PART_UNIT))
    await settle()
    expect(drive.parts).toEqual([]) // Exactly at the edge: the last byte is kept back.
    await uploader.append('rec-1', new ArrayBuffer(100))
    await settle()
    expect(drive.parts).toEqual([{ from: 0, size: 4 * PART_UNIT, total: null }])

    await uploader.end('rec-1', 65, ['u1', 'u2'])
    await settle()
    expect(drive.finished).toEqual([{ duration_seconds: 65, size_bytes: 4 * PART_UNIT + 100, participant_ids: ['u1', 'u2'] }])
    expect(drive.parts.at(-1)).toEqual({ from: 4 * PART_UNIT, size: 100, total: 4 * PART_UNIT + 100 })
    // In Drive: nothing is left on this computer.
    expect(store.recordings.size).toBe(0)
    expect(uploader.getState().size).toBe(0)
    expect([...drive.organizations]).toEqual(['acme'])
  })

  it('goes on after the tab was closed, from what Drive already has', async () => {
    drive.sessions = 1
    drive.received = PART_UNIT
    store.recordings.set('rec-1', recording({ size: 2 * PART_UNIT + 5 }))
    store.recordings.set('other', recording({ id: 'other', userId: 'someone-else', size: 10 }))

    await uploader.resume('u1')
    await settle()

    // It ended with the last part that was stored.
    expect(drive.finished[0]).toMatchObject({ duration_seconds: 60, size_bytes: 2 * PART_UNIT + 5 })
    expect(drive.parts).toEqual([{ from: PART_UNIT, size: PART_UNIT + 5, total: 2 * PART_UNIT + 5 }])
    expect([...store.recordings.keys()]).toEqual(['other'])
  })

  it('retries with growing pauses, gives up after 5 tries, and starts over on "Retry upload"', async () => {
    store.recordings.set('rec-1', recording({ size: 500, durationSeconds: 60 }))
    drive.answer = () => new TypeError('Failed to fetch')
    await uploader.resume('u1')
    await settle()

    expect(uploader.getState().get('rec-1')).toMatchObject({ status: 'retrying', attempt: 2, nextAt: Date.now() + 5_000 })
    await vi.advanceTimersByTimeAsync(5_000)
    expect(uploader.getState().get('rec-1')).toMatchObject({ status: 'retrying', attempt: 3, nextAt: Date.now() + 15_000 })
    await vi.advanceTimersByTimeAsync(15_000 + 30_000 + 60_000)
    expect(uploader.getState().get('rec-1')).toMatchObject({ status: 'failed', error: 'network_error' })
    expect(drive.reports.map((report) => report.status)).toEqual(['retrying', 'retrying', 'retrying', 'retrying', 'failed'])
    expect(uploader.busy).toBe(false)

    drive.answer = null
    uploader.retry('rec-1')
    await settle()
    expect(store.recordings.size).toBe(0)
  })

  it('waits for a connected Drive, and starts as soon as there is one', async () => {
    drive.refuse = new ApiError(409, { code: 'drive_not_connected' })
    store.recordings.set('rec-1', recording({ size: 500, durationSeconds: 60 }))
    await uploader.resume('u1')
    await settle()
    expect(uploader.getState().get('rec-1')).toMatchObject({ status: 'pending', error: 'drive_not_connected' })
    expect(drive.finished).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(60_000)
    expect(uploader.getState().get('rec-1')).toMatchObject({ status: 'pending' })
    drive.refuse = null
    uploader.retry()
    await settle()
    expect(drive.complete).toBe(true)
    expect(drive.finished).toHaveLength(1)
  })

  it('stops at a full Drive until someone retries', async () => {
    store.recordings.set('rec-1', recording({ size: 500, durationSeconds: 60 }))
    drive.answer = () => ({ status: 403, uploaded: null, reason: 'storageQuotaExceeded' })
    await uploader.resume('u1')
    await vi.advanceTimersByTimeAsync(600_000)
    expect(uploader.getState().get('rec-1')).toMatchObject({ status: 'failed', error: 'drive_full' })
    expect(drive.reports).toEqual([{ uploaded_bytes: 0, status: 'failed', error: 'drive_full' }])
    expect(store.recordings.size).toBe(1)
  })

  it('asks the API how much arrived when the browser cannot see it', async () => {
    store.recordings.set('rec-1', recording({ size: 40 * PART_UNIT, durationSeconds: 60 }))
    const real = drive.sendPart
    const blind = new RecordingUploader({ store, api: drive.api, exclusive: (_name, work) => work(), sendPart: async (...input) => ({ ...(await real(...input)), uploaded: null }) })
    await blind.resume('u1')
    await settle()
    expect(drive.parts.map((part) => part.size)).toEqual([32 * PART_UNIT, 8 * PART_UNIT])
    expect(store.recordings.size).toBe(0)
  })

  it('keeps the recording when the user signs out, and drops an empty one', async () => {
    drive.refuse = new ApiError(401, { code: 'unauthenticated' })
    store.recordings.set('rec-1', recording({ size: 500, durationSeconds: 60, reported: true }))
    store.recordings.set('empty', recording({ id: 'empty', size: 0, durationSeconds: 0 }))
    await uploader.resume('u1')
    await settle()
    expect([...store.recordings.keys()]).toEqual(['rec-1'])
    expect(uploader.getState().size).toBe(0)
    expect(drive.reports).toEqual([{ uploaded_bytes: 0, status: 'failed', error: 'empty' }])
  })

  it('makes one file of everything, with a safe name', async () => {
    store.recordings.set('rec-1', recording({ title: 'Studio: A/B', size: 40 * PART_UNIT }))
    const file = await uploader.file('rec-1')
    expect(file?.name).toBe('Studio A B 1970-01-01.webm')
    expect(file?.blob.size).toBe(40 * PART_UNIT)
  })
})

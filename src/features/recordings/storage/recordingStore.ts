/** A recording kept in this browser until Google Drive has all of it. */
export interface StoredRecording {
  id: string
  /** Organization slug. */
  organization: string
  userId: string
  title: string
  mimeType: string
  startedAt: number
  /** Bytes stored so far. */
  size: number
  /** When the last part was stored. */
  updatedAt: number
  participantIds: string[]
  /** Set once the recording ended. */
  durationSeconds: number | null
  /** The API knows it ended. */
  reported: boolean
}

export interface RecordingStore {
  list(userId: string): Promise<StoredRecording[]>
  get(id: string): Promise<StoredRecording | null>
  create(recording: StoredRecording): Promise<void>
  update(id: string, patch: Partial<StoredRecording>): Promise<void>
  /** Adds the next part to the end of the file. */
  append(id: string, data: ArrayBuffer): Promise<void>
  /** Bytes `from` (included) to `to` (excluded). */
  read(id: string, from: number, to: number): Promise<Blob>
  remove(id: string): Promise<void>
}

interface Chunk {
  recording: string
  /** Position of its first byte in the file. */
  offset: number
  data: ArrayBuffer
}

const DATABASE = 'cirvo-recordings'
const RECORDINGS = 'recordings'
const CHUNKS = 'chunks'

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Storage failed'))
  })

const done = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = transaction.onabort = () => reject(transaction.error ?? new Error('Storage failed'))
  })

/** Recordings in IndexedDB: they survive a closed tab or a crash, and the upload goes on the next time. */
export class IndexedDbRecordingStore implements RecordingStore {
  private database: Promise<IDBDatabase> | null = null

  async list(userId: string) {
    const db = await this.open()
    const all = await result<StoredRecording[]>(db.transaction(RECORDINGS).objectStore(RECORDINGS).getAll())
    return all.filter((recording) => recording.userId === userId).toSorted((a, b) => a.startedAt - b.startedAt)
  }

  async get(id: string) {
    const db = await this.open()
    return (await result<StoredRecording | undefined>(db.transaction(RECORDINGS).objectStore(RECORDINGS).get(id))) ?? null
  }

  async create(recording: StoredRecording) {
    const db = await this.open()
    const transaction = db.transaction(RECORDINGS, 'readwrite')
    transaction.objectStore(RECORDINGS).put(recording)
    await done(transaction)
  }

  async update(id: string, patch: Partial<StoredRecording>) {
    const db = await this.open()
    const transaction = db.transaction(RECORDINGS, 'readwrite')
    const finished = done(transaction)
    const store = transaction.objectStore(RECORDINGS)
    const current = await result<StoredRecording | undefined>(store.get(id))
    if (current) store.put({ ...current, ...patch })
    await finished
  }

  async append(id: string, data: ArrayBuffer) {
    const db = await this.open()
    const transaction = db.transaction([RECORDINGS, CHUNKS], 'readwrite')
    const finished = done(transaction)
    const store = transaction.objectStore(RECORDINGS)
    const current = await result<StoredRecording | undefined>(store.get(id))
    if (current) {
      transaction.objectStore(CHUNKS).put({ recording: id, offset: current.size, data } satisfies Chunk)
      store.put({ ...current, size: current.size + data.byteLength, updatedAt: Date.now() })
    }
    await finished
  }

  async read(id: string, from: number, to: number) {
    const db = await this.open()
    const chunks = db.transaction(CHUNKS).objectStore(CHUNKS)
    // The part that holds byte `from` starts at or before it.
    const before = await result(chunks.openKeyCursor(IDBKeyRange.bound([id, 0], [id, from]), 'prev'))
    const first = before ? (before.key as [string, number])[1] : from
    const found = await result<Chunk[]>(chunks.getAll(IDBKeyRange.bound([id, first], [id, to], false, true)))

    return new Blob(found.map((chunk) => chunk.data.slice(Math.max(0, from - chunk.offset), Math.min(chunk.data.byteLength, to - chunk.offset))))
  }

  async remove(id: string) {
    const db = await this.open()
    const transaction = db.transaction([RECORDINGS, CHUNKS], 'readwrite')
    transaction.objectStore(RECORDINGS).delete(id)
    transaction.objectStore(CHUNKS).delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]))
    await done(transaction)
  }

  private open() {
    this.database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore(RECORDINGS, { keyPath: 'id' })
        request.result.createObjectStore(CHUNKS, { keyPath: ['recording', 'offset'] })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('Storage failed'))
    }).catch((error: unknown) => {
      this.database = null
      throw error
    })
    return this.database
  }
}

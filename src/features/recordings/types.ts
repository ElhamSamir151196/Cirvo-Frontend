export type RecordingStatus = 'recording' | 'pending' | 'uploading' | 'retrying' | 'uploaded' | 'failed'

/** A row of `GET /recordings`. */
export interface Recording {
  id: string
  title: string
  host: { id: string; name: string } | null
  room: { id: string; name: string } | null
  status: RecordingStatus
  error: string | null
  attempts: number
  started_at: string
  duration_seconds: number | null
  size_bytes: number | null
  uploaded_bytes: number
  drive_url: string | null
  /** The file is still on the host's computer, which hasn't been heard from for a few minutes. */
  waiting_for_host: boolean
  is_host: boolean
}

/** `GET /drive`. `email` is there for admins only. */
export interface DriveState {
  /** This installation can connect a Google Drive. */
  available: boolean
  status: 'connected' | 'expired' | 'error' | null
  folder: string | null
  folder_name: string | null
  email?: string | null
}

/** `POST /recordings/{id}/upload`: where to send the file, and from which byte. */
export interface UploadTarget {
  status: RecordingStatus
  upload_url: string | null
  uploaded_bytes: number
}

import { recordingsApi } from './api/recordingsApi'
import { IndexedDbRecordingStore } from './storage/recordingStore'
import { RecordingUploader } from './upload/RecordingUploader'

/** One uploader for the whole app: uploads go on while you move between pages. */
export const uploader = new RecordingUploader({ store: new IndexedDbRecordingStore(), api: recordingsApi })

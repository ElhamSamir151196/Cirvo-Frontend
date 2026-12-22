import { useSyncExternalStore } from 'react'
import { uploader } from '../uploader'

/** Recordings on this computer that aren't in Drive yet, by recording id. */
export const useUploads = () => useSyncExternalStore(uploader.subscribe, uploader.getState)

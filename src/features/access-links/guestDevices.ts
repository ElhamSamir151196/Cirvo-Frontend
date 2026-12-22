import { MEDIA_PREFERENCES } from '@/features/office/media/MediaSession'

/** What a guest chose before entering. Off until they turn it on. */
export interface DeviceChoice {
  microphone: boolean
  camera: boolean
}

/**
 * A guest's choice lives in this tab only (sessionStorage): it never mixes with the saved choice of a
 * member using the same browser. Storage can be blocked; the choice then lasts until a reload.
 */
const memory = new Map<string, string>()
export const guestMediaStorage: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem(key) {
    try {
      return window.sessionStorage.getItem(key) ?? memory.get(key) ?? null
    } catch {
      return memory.get(key) ?? null
    }
  },
  setItem(key, value) {
    memory.set(key, value)
    try {
      window.sessionStorage.setItem(key, value)
    } catch {
      // Kept in memory.
    }
  },
}

export function readDeviceChoice(): DeviceChoice {
  try {
    const saved = JSON.parse(guestMediaStorage.getItem(MEDIA_PREFERENCES) ?? '{}') as Partial<DeviceChoice>
    return { microphone: saved.microphone === true, camera: saved.camera === true }
  } catch {
    return { microphone: false, camera: false }
  }
}

export const saveDeviceChoice = (choice: DeviceChoice) => guestMediaStorage.setItem(MEDIA_PREFERENCES, JSON.stringify(choice))

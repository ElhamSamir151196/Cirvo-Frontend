import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { setOrganizationResolver } from '@/lib/api/client'

interface OrganizationState {
  /** Slug of the organization the user is working in (sent as X-Organization). */
  slug: string | null
  select: (slug: string | null) => void
}

export const ORGANIZATION_STORAGE_KEY = 'cirvo.organization'

/** The organization picked in the sidebar switcher. Persisted so a reload stays in the same company. */
export const useOrganizationStore = create<OrganizationState>()(
  persist((set) => ({ slug: null, select: (slug) => set({ slug }) }), {
    name: ORGANIZATION_STORAGE_KEY,
    storage: createJSONStorage(() => localStorage),
  }),
)

setOrganizationResolver(() => useOrganizationStore.getState().slug)

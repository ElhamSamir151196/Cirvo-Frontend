import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SidebarState {
  collapsed: boolean
  toggle: () => void
}

/** Whether the desktop sidebar is folded to icons, remembered per browser. The phone menu always opens in full. */
export const useSidebar = create<SidebarState>()(
  persist((set) => ({ collapsed: false, toggle: () => set((state) => ({ collapsed: !state.collapsed })) }), { name: 'cirvo.sidebar' }),
)

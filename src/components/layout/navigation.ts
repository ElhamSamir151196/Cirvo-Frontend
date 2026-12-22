import type { IconName } from '@/components/ui/Icon'

export interface NavItem {
  key: string
  icon: IconName
  /** Route; undefined = screen of a later phase (shown as "soon"). */
  to?: string
  /** Shown only when the current membership has this permission (all of them, for a list). */
  permission?: string | string[]
  /** Hidden when the current membership has this permission. */
  unless?: string
  /** Live count shown on the item. */
  badge?: 'unreadMessages'
}

export interface NavSection {
  key: string
  items: NavItem[]
}

/** Sidebar of the admin design (Frame "Admin dashboard"), filtered by permission per role. */
export const navigation: NavSection[] = [
  {
    key: 'main',
    items: [
      { key: 'overview', icon: 'overview', to: '/app' },
      { key: 'virtualOffice', icon: 'office', to: '/app/office', permission: 'office.enter' },
      { key: 'messages', icon: 'message', to: '/app/messages', permission: 'messages.send', badge: 'unreadMessages' },
    ],
  },
  {
    key: 'attendance',
    items: [
      { key: 'todayAttendance', icon: 'attendance', to: '/app/attendance', permission: 'attendance.adjust' },
      { key: 'studentsAttendance', icon: 'attendance', to: '/app/students-attendance', permission: 'attendance.view_students', unless: 'attendance.adjust' },
      { key: 'schedules', icon: 'calendar', to: '/app/schedules', permission: 'schedules.manage' },
      // Mentors host sessions ("My sessions"); students attend them ("My schedule").
      { key: 'mySessions', icon: 'calendar', to: '/app/my-schedule', permission: ['schedules.view_own', 'attendance.view_students'], unless: 'schedules.manage' },
      { key: 'mySchedule', icon: 'calendar', to: '/app/my-schedule', permission: 'schedules.view_own', unless: 'attendance.view_students' },
      { key: 'myAttendance', icon: 'chart', to: '/app/my-attendance', permission: 'attendance.view_own', unless: 'attendance.adjust' },
      { key: 'reports', icon: 'chart', to: '/app/reports', permission: 'reports.view' },
    ],
  },
  {
    key: 'workspace',
    items: [
      { key: 'members', icon: 'users', to: '/app/members', permission: 'members.view' },
      { key: 'rooms', icon: 'door', to: '/app/rooms', permission: 'rooms.manage' },
      { key: 'recordings', icon: 'video', to: '/app/recordings', permission: 'recordings.view' },
      { key: 'accessLinks', icon: 'link', to: '/app/access-links', permission: 'access_links.manage' },
    ],
  },
  {
    key: 'organization',
    items: [
      { key: 'auditLog', icon: 'audit', to: '/app/audit-log', permission: 'audit.view' },
      { key: 'billing', icon: 'billing', permission: 'billing.manage' },
      { key: 'preferences', icon: 'settings', to: '/app/preferences', permission: 'settings.manage' },
    ],
  },
]

/** Platform operator's section (super admins only; not tied to an organization's permissions). */
export const platformNavigation: { key: string; to: string; icon: IconName }[] = [
  { key: 'platformOverview', to: '/platform', icon: 'platform' },
  { key: 'platformCompanies', to: '/platform/organizations', icon: 'office' },
  { key: 'platformUsers', to: '/platform/users', icon: 'users' },
  { key: 'platformContact', to: '/platform/contact-messages', icon: 'mail' },
  { key: 'platformAudit', to: '/platform/audit-log', icon: 'audit' },
]

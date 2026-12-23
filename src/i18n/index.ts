import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import arAttendance from './locales/ar/attendance.json'
import arDashboard from './locales/ar/dashboard.json'
import arEntry from './locales/ar/entry.json'
import arMessages from './locales/ar/messages.json'
import arNotifications from './locales/ar/notifications.json'
import arOffice from './locales/ar/office.json'
import arPlatform from './locales/ar/platform.json'
import arRecordings from './locales/ar/recordings.json'
import arReports from './locales/ar/reports.json'
import arAudit from './locales/ar/audit.json'
import arAuth from './locales/ar/auth.json'
import arCommon from './locales/ar/common.json'
import arLinks from './locales/ar/links.json'
import arMembers from './locales/ar/members.json'
import arRooms from './locales/ar/rooms.json'
import arSchedules from './locales/ar/schedules.json'
import arSettings from './locales/ar/settings.json'
import arSite from './locales/ar/site.json'
import enAttendance from './locales/en/attendance.json'
import enDashboard from './locales/en/dashboard.json'
import enEntry from './locales/en/entry.json'
import enMessages from './locales/en/messages.json'
import enNotifications from './locales/en/notifications.json'
import enOffice from './locales/en/office.json'
import enPlatform from './locales/en/platform.json'
import enRecordings from './locales/en/recordings.json'
import enReports from './locales/en/reports.json'
import enAudit from './locales/en/audit.json'
import enAuth from './locales/en/auth.json'
import enCommon from './locales/en/common.json'
import enLinks from './locales/en/links.json'
import enMembers from './locales/en/members.json'
import enRooms from './locales/en/rooms.json'
import enSchedules from './locales/en/schedules.json'
import enSettings from './locales/en/settings.json'
import enSite from './locales/en/site.json'

export const SUPPORTED_LANGUAGES = ['en', 'ar'] as const
export type Language = (typeof SUPPORTED_LANGUAGES)[number]

const RTL_LANGUAGES: readonly Language[] = ['ar']

export const isRtl = (language: string) => RTL_LANGUAGES.includes(language as Language)

/** Keep <html lang dir> in sync so Tailwind logical utilities (ms-*, pe-*, …) flip for Arabic. */
export const applyDocumentDirection = (language: string) => {
  document.documentElement.lang = language
  document.documentElement.dir = isRtl(language) ? 'rtl' : 'ltr'
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { common: enCommon, auth: enAuth, members: enMembers, audit: enAudit, settings: enSettings, rooms: enRooms, links: enLinks, schedules: enSchedules, attendance: enAttendance, dashboard: enDashboard, recordings: enRecordings, reports: enReports, messages: enMessages, notifications: enNotifications, office: enOffice, platform: enPlatform, site: enSite, entry: enEntry },
      ar: { common: arCommon, auth: arAuth, members: arMembers, audit: arAudit, settings: arSettings, rooms: arRooms, links: arLinks, schedules: arSchedules, attendance: arAttendance, dashboard: arDashboard, recordings: arRecordings, reports: arReports, messages: arMessages, notifications: arNotifications, office: arOffice, platform: arPlatform, site: arSite, entry: arEntry },
    },
    defaultNS: 'common',
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LANGUAGES,
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'cirvo.language',
      caches: ['localStorage'],
    },
  })

applyDocumentDirection(i18n.resolvedLanguage ?? 'en')
i18n.on('languageChanged', applyDocumentDirection)

export default i18n

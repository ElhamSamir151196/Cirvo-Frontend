import { AttendancePage } from '@/features/attendance/pages/AttendancePage'
import { MyAttendancePage } from '@/features/attendance/pages/MyAttendancePage'
import { StudentsAttendancePage } from '@/features/attendance/pages/StudentsAttendancePage'
import { createBrowserRouter } from 'react-router'
import { AccessLinksPage } from '@/features/access-links/pages/AccessLinksPage'
import { GuestEntryPage } from '@/features/access-links/pages/GuestEntryPage'
import { PasswordlessSignInPage } from '@/features/access-links/pages/PasswordlessSignInPage'
import { PrivateLinkPage } from '@/features/access-links/pages/PrivateLinkPage'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { GuestOnly, RequireAuth, RequireSuperAdmin } from '@/features/auth/components/Guards'
import { AccountPage } from '@/features/auth/pages/AccountPage'
import { FirstPasswordPage } from '@/features/auth/pages/FirstPasswordPage'
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterCompanyPage } from '@/features/auth/pages/RegisterCompanyPage'
import { AuditLogPage } from '@/features/audit/pages/AuditLogPage'
import { AcceptInvitationPage } from '@/features/members/pages/AcceptInvitationPage'
import { MembersPage } from '@/features/members/pages/MembersPage'
import { RequirePermission } from '@/features/organization/components/RequirePermission'
import { ContactMessagesPage } from '@/features/platform/pages/ContactMessagesPage'
import { OrganizationDetailsPage } from '@/features/platform/pages/OrganizationDetailsPage'
import { OrganizationsPage } from '@/features/platform/pages/OrganizationsPage'
import { PlatformAuditLogPage } from '@/features/platform/pages/PlatformAuditLogPage'
import { PlatformHomePage } from '@/features/platform/pages/PlatformHomePage'
import { UserDetailsPage } from '@/features/platform/pages/UserDetailsPage'
import { UsersPage } from '@/features/platform/pages/UsersPage'
import { RoomsPage } from '@/features/rooms/pages/RoomsPage'
import { MySchedulePage } from '@/features/schedules/pages/MySchedulePage'
import { SchedulesPage } from '@/features/schedules/pages/SchedulesPage'
import { PreferencesPage } from '@/features/settings/pages/PreferencesPage'
import { AppHomePage } from '@/pages/AppHomePage'
import { MessagesPage } from '@/features/messages/pages/MessagesPage'
import { OfficePage } from '@/features/office/pages/OfficePage'
import { DriveCallbackPage } from '@/features/recordings/pages/DriveCallbackPage'
import { RecordingsPage } from '@/features/recordings/pages/RecordingsPage'
import { ReportsPage } from '@/features/reports/pages/ReportsPage'
import { SiteLayout } from '@/features/site/components/SiteLayout'
import { AboutPage } from '@/features/site/pages/AboutPage'
import { ContactPage } from '@/features/site/pages/ContactPage'
import { FeaturesPage } from '@/features/site/pages/FeaturesPage'
import { HelpPage } from '@/features/site/pages/HelpPage'
import { PricingPage } from '@/features/site/pages/PricingPage'
import { SecurityPage } from '@/features/site/pages/SecurityPage'
import { SiteHomePage } from '@/features/site/pages/SiteHomePage'
import { HomePage } from '@/pages/HomePage'
import { ErrorPage } from '@/pages/ErrorPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

/**
 * Route tree.
 *  /  /features /about /pricing /security /contact /help   public website (SiteLayout, design "Web")
 *  /login /register /forgot-password   guests only (AuthLayout, split design)
 *  /invite/:token                       SMS invitation link (public, works signed in or out)
 *  /g/:token  /p/:token                 guest link, passwordless sign-in (public)
 *  /w/:code                             private space link (signed-in members only)
 *  /first-password                      accounts made by an admin: offered to choose their own password
 *  /app/*                               signed-in users; each screen checks the role's permission
 *  /platform/*                          platform super admin
 *  /status                              API connection check (Phase 0 page)
 */
export const routes = [
  {
    element: <SiteLayout />,
    children: [
      { index: true, element: <SiteHomePage /> },
      { path: 'features', element: <FeaturesPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'pricing', element: <PricingPage /> },
      { path: 'security', element: <SecurityPage /> },
      { path: 'contact', element: <ContactPage /> },
      { path: 'help', element: <HelpPage /> },
    ],
  },
  {
    element: <GuestOnly />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: 'login', element: <LoginPage /> },
          { path: 'register', element: <RegisterCompanyPage /> },
          { path: 'forgot-password', element: <ForgotPasswordPage /> },
        ],
      },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: 'invite/:token', element: <AcceptInvitationPage /> },
      { path: 'g/:token', element: <GuestEntryPage /> },
      { path: 'p/:token', element: <PasswordlessSignInPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      { element: <AuthLayout />, children: [{ path: 'first-password', element: <FirstPasswordPage /> }] },
      {
        element: <DashboardLayout />,
        children: [
          { path: 'app', element: <AppHomePage /> },
          { path: 'app/account', element: <AccountPage /> },
          { element: <RequirePermission permission="members.view" />, children: [{ path: 'app/members', element: <MembersPage /> }] },
          { element: <RequirePermission permission="schedules.manage" />, children: [{ path: 'app/schedules', element: <SchedulesPage /> }] },
          { element: <RequirePermission permission="schedules.view_own" />, children: [{ path: 'app/my-schedule', element: <MySchedulePage /> }] },
          { element: <RequirePermission permission="attendance.adjust" />, children: [{ path: 'app/attendance', element: <AttendancePage /> }] },
          { element: <RequirePermission permission="attendance.view_students" />, children: [{ path: 'app/students-attendance', element: <StudentsAttendancePage /> }] },
          { element: <RequirePermission permission="attendance.view_own" />, children: [{ path: 'app/my-attendance', element: <MyAttendancePage /> }] },
          { element: <RequirePermission permission="office.enter" />, children: [{ path: 'app/office', element: <OfficePage /> }] },
          { element: <RequirePermission permission="messages.send" />, children: [{ path: 'app/messages', element: <MessagesPage /> }] },
          { element: <RequirePermission permission="recordings.view" />, children: [{ path: 'app/recordings', element: <RecordingsPage /> }] },
          { element: <RequirePermission permission="settings.manage" />, children: [{ path: 'app/drive/callback', element: <DriveCallbackPage /> }] },
          { element: <RequirePermission permission="reports.view" />, children: [{ path: 'app/reports', element: <ReportsPage /> }] },
          { element: <RequirePermission permission="rooms.manage" />, children: [{ path: 'app/rooms', element: <RoomsPage /> }] },
          { element: <RequirePermission permission="access_links.manage" />, children: [{ path: 'app/access-links', element: <AccessLinksPage /> }] },
          { path: 'w/:code', element: <PrivateLinkPage /> },
          { element: <RequirePermission permission="audit.view" />, children: [{ path: 'app/audit-log', element: <AuditLogPage /> }] },
          { element: <RequirePermission permission="settings.manage" />, children: [{ path: 'app/preferences', element: <PreferencesPage /> }] },
          {
            path: 'platform',
            element: <RequireSuperAdmin />,
            children: [
              { index: true, element: <PlatformHomePage /> },
              { path: 'organizations', element: <OrganizationsPage /> },
              { path: 'organizations/:slug', element: <OrganizationDetailsPage /> },
              { path: 'users', element: <UsersPage /> },
              { path: 'users/:id', element: <UserDetailsPage /> },
              { path: 'contact-messages', element: <ContactMessagesPage /> },
              { path: 'audit-log', element: <PlatformAuditLogPage /> },
            ],
          },
        ],
      },
    ],
  },
  {
    element: <PublicLayout />,
    children: [
      { path: 'status', element: <HomePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter([{ errorElement: <ErrorPage />, children: routes }])

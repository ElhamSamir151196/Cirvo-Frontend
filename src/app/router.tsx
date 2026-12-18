import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from '@/components/layout/AppLayout'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { GuestOnly, RequireAuth, RequireSuperAdmin } from '@/features/auth/components/Guards'
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterCompanyPage } from '@/features/auth/pages/RegisterCompanyPage'
import { PendingOrganizationsPage } from '@/features/platform/pages/PendingOrganizationsPage'
import { AppHomePage } from '@/pages/AppHomePage'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

/**
 * Route tree.
 *  /login /register /forgot-password   guests only (AuthLayout, split design)
 *  /app/*                               signed-in users (role dashboards come in Phase 2)
 *  /platform/*                          platform super admin
 *  /status                              API connection check (Phase 0 page)
 */
export const routes = [
  { index: true, element: <Navigate to="/app" replace /> },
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
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: 'app', element: <AppHomePage /> },
          { element: <RequireSuperAdmin />, children: [{ path: 'platform/organizations', element: <PendingOrganizationsPage /> }] },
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

export const router = createBrowserRouter(routes)

# Cirvo — Virtual Office (Web Frontend)

React single-page app for **Cirvo**, a multi-tenant virtual office SaaS: a 2D office where avatars walk and talk, plus scheduling, attendance tracking and reporting for mentors and students.

This app talks **only** to the Laravel API (`/api/v1`), the same API the mobile app uses.

| | |
|---|---|
| Backend API | `virtual-office-backend` repo (Laravel) |
| World server | `virtual-office-world` repo (Node.js, Phase 8) |
| Design | Figma file **cirvo**, page **Ui** |
| Spec | `Virtual_Office_SaaS_SRS_v1.pdf` + `Work_Plan.md` |

---

## Tech stack

| Concern | Library | Why |
|---|---|---|
| Build / dev server | **Vite** | Fast dev server and build |
| UI | **React 19 + TypeScript** | Typed components |
| Styling | **Tailwind CSS v4** | Utility classes; logical properties (`ms-*`, `pe-*`) flip automatically for RTL |
| Routing | **React Router** | Nested layouts per role (admin / mentor / student) |
| Server state | **TanStack Query** | Caching, loading and error states for API data |
| Client state | **Zustand** | Small global stores (auth session, UI) |
| HTTP | **Axios** (`fetch` adapter) | One client with interceptors for language + token + error mapping |
| Forms | **react-hook-form + zod** | Validation that mirrors the API rules |
| i18n | **i18next** | Arabic + English, RTL switch |
| Tests | **Vitest + Testing Library + MSW**, **Playwright** | Unit, component, end-to-end |
| Coming later | PixiJS (world), LiveKit React SDK (media), Laravel Echo (messages) | |

## Requirements

- Node.js **24+**
- The backend running locally (default `http://localhost:8000`) for real data. Tests do not need it.

## Getting started

```bash
npm install
cp .env.example .env        # adjust VITE_API_URL if your API runs elsewhere
npm run dev                 # http://localhost:5173
```

### Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8000/api/v1` | Base URL of the Laravel API |
| `VITE_APP_NAME` | `Cirvo` | Display name |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production (`dist/`) |
| `npm run lint` | Lint with oxlint |
| `npm run typecheck` | TypeScript check only |
| `npm test` | Unit + component tests (Vitest) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:e2e` | End-to-end tests (Playwright, starts the dev server itself) |
| `npm run test:all` | Everything above, in order |

First time running e2e tests: `npx playwright install chromium`.

## Project structure

```
src/
  app/            App wiring: providers, router, query client
  config/         Typed environment variables
  lib/
    api/          Axios client, ApiError, shared API types (response envelope)
    utils/        Small helpers (cn = class-name merge)
  i18n/           i18next setup + locales/{en,ar}/*.json, RTL handling
  components/
    layout/       Page layouts (public, admin, mentor, student…)
    ui/           Reusable UI kit components (from the Figma "ui kit" page)
  features/       One folder per business feature
    <feature>/
      api/        Query/mutation hooks + request functions
      components/ Feature components (+ their *.test.tsx)
  pages/          Route-level pages
  test/           Test setup, MSW server, render helper
e2e/              Playwright end-to-end specs
```

**Rule of thumb:** a page composes features; a feature owns its API hooks and components; `components/ui` never calls the API.

## API conventions (shared with mobile)

Every response uses the same envelope (see `src/lib/api/types.ts`):

```jsonc
// success
{ "success": true, "message": null, "data": { }, "meta": { "pagination": { } } }
// error
{ "success": false, "message": "Translated message", "code": "validation_error", "errors": { "phone": ["…"] } }
```

- The client sends `Accept-Language: en|ar` on every request, so messages come back in the user's language.
- Errors are converted to `ApiError` (`status`, `code`, `errors`) — UI code switches on `code`, never on message text.
- The bearer token is attached automatically once the auth feature is in place (Phase 1).

## Arabic / RTL

- Switching language updates `<html lang dir>` (`src/i18n/index.ts`).
- Use Tailwind **logical** utilities (`ms-4`, `pe-2`, `start-0`, `text-start`) instead of `ml-*`/`mr-*`/`left-*` so layouts mirror correctly.
- All user-facing text goes through `t('key')`; add keys to **both** `locales/en` and `locales/ar`.

## Testing strategy

| Level | Tool | Location | Example |
|---|---|---|---|
| Unit | Vitest | next to the code, `*.test.ts` | `src/i18n/i18n.test.ts` |
| Component | Vitest + Testing Library + MSW (mocked API) | `*.test.tsx` | `ApiStatusCard.test.tsx` |
| End-to-end | Playwright (API mocked with `page.route`) | `e2e/*.spec.ts` | `e2e/home.spec.ts` |

CI (`.github/workflows/ci.yml`) runs lint, build, unit/component and e2e tests on every push to `main`.

## Progress

| Phase | Status |
|---|---|
| 0 — Foundation (tooling, i18n/RTL, API client, tests, CI) | ✅ Done — awaiting review |
| 1 — Authentication screens | ⏳ Next |

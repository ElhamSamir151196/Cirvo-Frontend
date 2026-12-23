# Cirvo — Virtual Office (Web Frontend)

React single-page app for **Cirvo**, a multi-tenant virtual office SaaS: a 2D office where avatars walk and talk, plus scheduling, attendance tracking and reporting for mentors and students.

This app talks **only** to the Laravel API (`/api/v1`), the same API the mobile app uses.

| | |
|---|---|
| Backend API | `virtual-office-backend` repo (Laravel) |
| World server | `Cirvo-World-Server` repo (Node.js WebSocket server, Phase 8) |
| Design | Figma file **cirvo**, pages **Ui** (app) and **Web** (public website) |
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
| `VITE_REVERB_APP_KEY` | *(empty)* | The backend's `REVERB_APP_KEY`. Empty = messages poll instead of arriving live |
| `VITE_REVERB_HOST` / `VITE_REVERB_PORT` / `VITE_REVERB_SCHEME` | `localhost` / `8080` / `http` | Where `php artisan reverb:start` listens |

### Deploying on Vercel

The repo is connected to Vercel; every push to `main` deploys. `vercel.json` sends every path
(`/pricing`, `/app/...`) to `index.html` so links and refreshes open the right page, and caches the
hashed files in `/assets` for a year. A deployment removes the old files: a missing one answers 404, and
a tab left open on the old version reloads itself once (`lazyWithReload`).

The `VITE_*` values are read **at build time**: set them in Vercel → Project → Settings → Environment
Variables, then redeploy. Until the API is hosted they fall back to `localhost`, so the website pages work
but signing in and the Contact form do not. Once the API has a public HTTPS address, add the Vercel URL to
the backend's `FRONTEND_URL` (CORS).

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

## Authentication

| Route | Screen (Figma) | Access |
|---|---|---|
| `/login` | Sign in + "pending / not approved" alerts (authentication 1, 4, 5) | guests |
| `/register` | Register your company → "Request sent" (authentication 2) | guests |
| `/forgot-password` | Phone → 4-digit code + new password → done (authentication 6–9) | guests |
| `/first-password` | Accounts an admin made: offered to choose your own password at sign-in, or keep it for now | signed in |
| `/app/account` | My account (gear next to your name): your details, change password | signed in |
| `/app` | Landing after sign-in (role dashboards arrive in Phase 2) | signed in |
| `/platform` | Platform overview: company, account and message counts, companies waiting for review, latest activity | platform super admin |
| `/platform/organizations` | All companies: status filter, search, pages | platform super admin |
| `/platform/organizations/:slug` | Company details and activity; approve, reject, suspend (with a reason) or reactivate | platform super admin |
| `/platform/users` | All accounts: status filter, search, one company's accounts | platform super admin |
| `/platform/users/:id` | Account details, companies and activity; suspend, reactivate, sign out everywhere | platform super admin |
| `/platform/contact-messages` | Messages from the public Contact page; mark as handled | platform super admin |
| `/platform/audit-log` | What platform admins did, when and why | platform super admin |
| `/status` | API connection check | everyone |

How it works:

- `features/auth/store/authStore.ts` keeps the Bearer token + user (Zustand, persisted in `localStorage` under `cirvo.auth`).
  The API client reads the token from it; any `401` from the API signs the user out (e.g. the session was revoked from another device).
- Route guards (`features/auth/components/Guards.tsx`): `RequireAuth`, `GuestOnly`, `RequireSuperAdmin`.
  They only shape navigation — the API enforces every permission.
- Forms: react-hook-form + zod for instant feedback; API `422` errors are mapped back onto the same fields
  (`utils/serverErrors.ts`). Error alerts show the API message, already translated through `Accept-Language`.
- Sign-in error `code`s handled: `invalid_credentials`, `organization_pending`, `organization_rejected`,
  `organization_suspended`, `account_suspended`, `too_many_requests`.
- The phone field sends `phone` + `country_code`; the API normalizes to E.164. Phone inputs and code boxes stay LTR in Arabic.
- Each sign-in sends a readable `device_name` ("Chrome on Windows") for the active-sessions list.
- Tenant endpoints get `X-Organization` from `setOrganizationResolver()` (wired when the organization switcher lands).

## Dashboard, members, preferences & audit log (Phase 2)

| Route | Who | Screen |
|---|---|---|
| `/app` | signed in | Dashboard shell + overview |
| `/app/members` | `members.view` | Members table, tabs per role, team filter, search, inline role/team change, suspend / remove / revoke sessions, invite modal, **Add member** (an account with a password you give the person yourself, shown once to copy), pending invites (copy link, resend, revoke), teams |
| `/app/audit-log` | `audit.view` | Timeline: translated sentence + before → after chips + reason |
| `/app/preferences` | `settings.manage` | Attendance policy and appearance & security switches (saves only changed fields) |
| `/invite/:token` | public | SMS invitation link: create account, or enter the existing account's password |

**Sidebar.** `components/layout/navigation.ts` lists every screen of the design with the permission it
needs; items the current role lacks are hidden, and screens of later phases show a *Soon* tag.

The button next to the logo folds the desktop sidebar to icons (names as tooltips); `components/layout/sidebarStore.ts`
remembers it per browser. On phones the menu always opens in full.

**Organization switcher.** The selected organization's slug lives in `features/organization/store`
(persisted) and is sent as `X-Organization` on every request. Tenant query keys start with
`['org', slug]`, and switching removes them, so another company's data is never shown.

**Permissions.** `useCurrentMembership().can('members.manage')` decides what to show; routes use
`<RequirePermission permission="…" />`. The API enforces the same rules — the UI only avoids dead ends.

## Rooms, access links & entry links (Phase 3)

| Route | Who | Screen |
|---|---|---|
| `/app/rooms` | `rooms.manage` | Room cards of a workspace (access badge, members of private rooms), "New room", "Access rules" (room type, private, guests, microphone, camera, screen share, recording + who may enter a private room) |
| `/app/access-links` | `access_links.manage` | Stat cards, every link incl. SMS member invites, revoke, waiting guests (host approval), "Create link" |
| `/w/:code` | signed in | Private space link: only members of that company can open it; the app switches to that company |
| `/g/:token` | public | Guest link: preview → display name → microphone / camera check while the host decides → the link's room. No account; the guest token stays in this browser tab only |
| `/p/:token` | public | Passwordless sign-in. It needs a click on purpose: SMS apps open links to build previews, and an automatic sign-in would use up the single-use link |

**Secret links are shown once.** Guest and passwordless links are stored as hashes on the server, so the
"Link ready" dialog is the only place their full URL appears; the table shows `…/g/AbCd1234…`.

**"Go to room"** opens the virtual office (Phase 8) and walks you into that room. It is disabled for a
private room you are not on the list of (`can_enter` from the API); the world server enforces the same rule.

## Schedules (Phase 4)

| Route | Who | Screen |
|---|---|---|
| `/app/schedules` | `schedules.manage` | Week calendar of everyone's sessions (Everyone / Mentors / Students, previous / next week, holidays shaded), "New schedule" (members or teams, start, end, grace period, timezone, weekdays or one date, attendance policy, color), a session's details (cancel / restore that session, edit or delete its schedule), "Holidays & absences" |
| `/app/my-schedule` | `schedules.view_own` | Mentors: "My sessions", a list with Done / Today / Upcoming and the expected number of people. Students: "My schedule", their week as a calendar with excused sessions marked |

**Times.** The API sends each session's local date and time in the organization's timezone together with
UTC, so the calendar places blocks without any timezone math in the browser. "Today" and the week (Saturday →
Friday, as in the design) are computed in the organization's timezone too (`features/schedules/utils/dates.ts`).

**Edits apply forward.** Editing a schedule changes upcoming sessions only; sessions that started keep the
policy they had, so past reports don't change. "Join" in "My sessions" stays disabled until the virtual office.

## Attendance (Phase 5)

| Route | Who | Screen |
|---|---|---|
| `/app/attendance` | `attendance.adjust` | "Today's attendance": counts per status, date / team / role / status filters, every member with scheduled time, first join, counted lateness, connected time (bar of the scheduled time), disconnects and status. "Adjust" corrects status, first join or connected minutes with a required reason, shows earlier corrections and lets the admin approve or reject a mentor's edit request. A banner points to waiting requests. "Export CSV" opens the design's "CSV ready" dialog |
| `/app/students-attendance` | `attendance.view_students` | Mentors: students of the sessions they're part of (present of expected, late, absent, average connected). "Request edit" sends a reason and a suggested status to the admins |
| `/app/my-attendance` | `attendance.view_own` | Students and mentors: punctuality rate with the trend against last month, sessions attended, average lateness, connected hours, a month calendar colored by status and recent sessions |

**Statuses come from the server.** The browser never calculates attendance: it shows what the API derived
from presence heartbeats. Lists refresh every minute while sessions run; a status that isn't final yet
(session or verification window still running) says so on hover. Connected time is shown as presence, not
as productive work.

**CSV.** Built from the rows the user can see (so it respects the role and filters), in the organization's
local times; values a spreadsheet would run as formulas are neutralized. Admins can also download the same
day from the API (`GET /attendance/export`).

**Presence.** Since Phase 8, being in the virtual office *is* the web presence signal: the world server
reports `joined` / `heartbeat` / `left` / idle to the API, so the web app sends nothing itself. The mobile app
can use `POST /attendance/presence`.

## Dashboards & reports (Phase 6)

| Route | Who | Screen |
|---|---|---|
| `/app` | `attendance.adjust` | Admin overview: greeting, members expected, team tabs; **Present now** (of expected), on time and late with the change against the day before, absent, pending review; late and absent members with their phone (tap to call) for today, yesterday or a picked date; punctuality of the last 14 days (stacked bars); "Needs your review"; who is in the office now; teams compared this week |
| `/app` | `attendance.view_own` | "My day" for mentors and students: next session (starts in, room, grace, the mentor's name for students), this month (attendance rate against the minimum, times late, connected vs scheduled hours), sessions left this week and today's sessions. Mentors also see their students present now, late today and **students needing follow-up** (late twice this week, below the minimum, under review) |
| `/app/reports` | `reports.view` | Daily / weekly / monthly report with previous / next period, team and role filters: scheduled vs connected hours and punctuality trend charts, and a row per member (sessions, punctuality, average lateness, connected / scheduled, left early). With `reports.export`: **Export CSV** (built by the API) and **Email schedule** (frequency + recipients, active schedules with their next send, recent sends) |

Mentors get the same report limited to the students of their own sessions (the API scopes it). All
numbers come from final attendance records: the home pages refresh every minute, the reports on demand.

**Charts** are plain SVG with no chart library. They are measured to their container so text keeps its size,
and each one has a legend for two or more series, a hover tooltip per period, and a hidden data table for
screen readers. Series colors were checked for color-vision deficiencies against the white surface.

**Next session** on the home pages links to the virtual office (Phase 8). Recordings (Phase 10) shown on the design's home pages come with their phases.

## Messages (Phase 7)

| Route | Who | Screen |
|---|---|---|
| `/app/messages` | `messages.send` | Channels, then direct messages, with unread counts; the open conversation with day separators, author and time, my messages on the end side in blue; **Write a message** + Send (Enter sends, Shift+Enter adds a line); **Load earlier messages**; **New message** searches members to write to |
| `/app/messages` | `messages.manage` | Also: **New channel** / **Edit** (name, description, who can read it: everyone, mentors or students, optional team) / **Archive**, and deleting anyone's message (recorded in the audit log) |

The sidebar's **Messages** item shows the unread total. A message appears right away while it is sent; if
sending fails it stays with **Retry**, which sends it again with the same client id, so it is never stored
twice. Authors can edit for 15 minutes and delete their messages; deleted ones show as "Message deleted".
Opening a conversation marks what is shown as read. Messages follow their own text direction (`dir="auto"`),
so English inside the Arabic layout and Arabic inside the English one both read correctly.

**Live updates.** With `VITE_REVERB_APP_KEY` set, Laravel Echo connects to Reverb and listens to every listed
conversation (`message.sent`, `message.updated`) and to the member's own channel (`conversation.started`).
Private channels are authorized through the API client, so the bearer token and `X-Organization` header
are sent. Without a key, the open conversation refreshes every 5 seconds and the lists every 15.

## Virtual office (Phase 8)

| Route | Who | Screen |
|---|---|---|
| `/app/office` | `office.enter` | The 2D office of the chosen workspace: rooms, hallways and furniture; everyone who is in it as an avatar (initials, name, status dot); **Online** list with where each person is; **You are in**; control bar with **Leave** and **Available / Busy** |

**How it connects.** The page loads the map from `GET /workspaces/{slug}/world`, then asks for a one-time
ticket (`POST …/world/ticket`, valid 60 s) and opens a WebSocket to the URL in the ticket (the world server).
The ticket is the only thing sent; the API token never leaves for the world server. Every reconnect asks for
a new ticket.

**Moving.** WASD or the arrow keys (held keys keep walking, ~7 tiles a second), or click the floor to walk
there along the shortest path. Your avatar moves at once (prediction); the world server is the authority and
answers each step. A refused step (wall, locked room, too fast) puts you back where the server says you are.
Drag to look around, scroll to zoom, **Reset view** follows you again. Typing in a field never moves you.

**Rooms.** "Go to room" on the Rooms page opens `/app/office?workspace=…&room=…` and walks you to the free
tile closest to the middle of that room. Private rooms you can't enter are drawn tinted with a lock, and the server refuses steps into
them, the same rule as `can_enter` on the Rooms page.

**Asking to enter.** Clicking a locked room, walking into its door or opening a link to it shows **Ask to enter**
(`hooks/useRoomEntry.ts`). While waiting the app checks the answer every 3 seconds; once an admin agrees it
sends a fresh ticket on the open connection and walks in, without a reload. Admins get the request on top of
every page, the office included, with a soft sound (`features/entry`, checked every 5 seconds):
**Allow** (this visit), **Always allow** (adds them to the room's list) or **Deny**. Guests waiting at a link appear in the
same place.

**Connection states.** *Connecting*, *Reconnecting* (backoff 1 s → 30 s, new ticket each time), *Open
somewhere else* (the same account opened the office in another tab or device: one avatar per person, with
**Use it here**), *Not available* (the world server isn't configured) and *You left* (**Enter again**).
After 5 minutes without keyboard or mouse you are shown as idle.

**Rendering.** PixiJS draws the map on a canvas. It is loaded only on this page (its own chunk), so other
screens don't pay for it. The map follows the layout direction for the overlays only; the office itself is
the same for everyone, so Arabic and English users see each other in the same places.

**Guests.** Someone with a public guest link (`/g/:token`) enters the link's room after the host lets them in,
full screen and without an account. Before entering they see their camera and choose whether the
microphone and camera start on (both start off); what the link or the room doesn't allow stays locked,
and the API refuses it too. They can't leave the room and only see the people in it. Revoking the link
disconnects them within 30 seconds. Members of the company who open the link while signed in are offered to
enter with their own account instead.

**Invite.** The button opens "Create access link" over the office, set to the room you are in when it takes guests,
so you create and copy a link without leaving.

**Room chat.** The message button in the control bar opens a chat with the people in the room you are in,
members and guests together. It goes through the world server and is live only: nothing is saved, newcomers
don't see earlier messages, and leaving the office clears it. There is no chat in the hallway. Guests need
**Chat** switched on in their link; without it they neither write nor receive room messages.

**Reactions and raised hand.** The smile button opens six emoji (👍 ❤️ 👏 😂 🎉 😮); one floats over your
avatar and on your camera tile for 4 seconds. The hand button raises your hand until you lower it or walk into
or out of a room; the online list shows raised hands first, in the order they went up. Everyone who sees you
sees both, guests included. They are live only and aren't part of recordings.

## Audio, video & screen sharing (Phase 9)

Walk up to someone and you are in a conversation with them; walk into a meeting room and you are in that
room's meeting. The world server decides this from where people stand (see the Cirvo-World-Server README,
"Conversations"); the page follows it.

| Where | What you see |
|---|---|
| Top of the map | **Your conversation**: "Talking with Omar Haddad" / "… and 2 others" / "Board room meeting", camera tiles (or initials) with a green ring for whoever is speaking and a muted microphone icon, the shared screen above them, **Leave conversation** / **Join again** |
| Map | A pulsing green ring around avatars that are speaking |
| Control bar | **Microphone**, **Camera**, **Share screen** (on = light, off = red with a slash) |

**How it connects** (`features/office/media/MediaSession.ts`, framework-free like `WorldConnection`):
the world server sends `media { space, pass }` → `POST /media/token { pass }` → connect to LiveKit with
the token. Walking into another conversation leaves the old media room first; a new pass for the same
conversation keeps the connection. An expired pass is renewed once (`media_pass`); a dropped media
connection rejoins with a fresh pass. `livekit-client` is loaded with the first conversation, in its own
chunk. Cameras are captured at 360p with a 180p simulcast layer (tiles are small), and adaptive stream /
dynacast only send the quality each viewer actually shows.

**Your choices.** Microphone and camera start **off** and stay as you set them from one conversation to
the next (and between visits, in `localStorage` `cirvo.media`); you can turn them on before reaching
anyone. Screen sharing needs a conversation and stops when you leave it. Controls the room doesn't allow
(Rooms → Access rules) are disabled with the reason as their tooltip; the server enforces the same.

**Problems are explained.** A blocked microphone / camera (browser permission) or a missing device shows a
note on how to allow it; closing the screen picker is just "not sharing". If the browser blocks sound
until the page is clicked, **Click to hear the others** appears. Without media on the server
(`503 media_unavailable`) the office works as before and the conversation bar says so.

**Testing.** `MediaSession` is tested with a fake room (join, switch, keep choices, pass renewal, leave
and rejoin, blocked devices, room permissions); the page test mocks `livekit-client`; the Playwright spec
drives the conversation bar against the fake world server.

## Top bar: language, dark mode, notifications

`EN | ع` switches the language and the moon / sun button switches dark mode; both are remembered in the browser
and shared with the public website. In dark mode the layout gets `.app-dark` (`index.css`), which turns the gray
scale and light tints around, so screens keep using `slate-*`, `bg-white` and `*-50`. Parts that are dark in both
modes (the office, gradient cards) carry `.fixed-colors`.

The bell (`features/notifications`) shows what needs you now, read from the features themselves: guests waiting
at a link (let them in right there), a session starting within 30 minutes or already on, attendance edit requests
and unread messages, each only for roles that may see it. An item goes away once it is dealt with. There is no
history.

## Shared screens

A screen someone shares fills the office for everyone else, with the people beside it. "Show office" makes it
small over the map; "Full screen" covers the page, turned sideways on a phone held upright. The presenter gets a
note with "Stop sharing" instead of the picture, which would repeat itself without end when the whole screen is
shared.

## Recordings (Phase 10)

People with `recordings.create` get a record button in the control bar. It works in meeting and guest rooms
whose access rules have **Recording allowed** on. Everyone in the room, guests included, sees who is
recording; with "Recording consent notice" on in Preferences they also get a notice.

**The recording is made in the host's browser** (`features/recordings/recorder`): cameras or the shared
screen are drawn on a 1280×720 canvas, all sound is mixed, and `MediaRecorder` turns it into WebM (MP4 in
Safari). Drawing is timed by a Web Worker so it goes on in a background tab. It stops when the host stops
it, leaves the room or its conversation, or closes the office.

**Uploading** (`upload/RecordingUploader.ts`): every 2 seconds a part is stored in IndexedDB, and parts go
straight to Google Drive while the meeting is still running. The API only opens the upload and says how far
it is. Problems are retried up to 5 times with growing pauses. After a closed tab or a crash the upload goes
on the next time the host opens Cirvo in the same browser. The local copy is deleted once Drive has the
file; until then **Save a copy** downloads it. The host has to keep Cirvo open until the upload is done.

`/app/recordings` lists recordings with their upload status. Admins connect Google Drive there, change the
folder and disconnect. Google returns to `/app/drive/callback`, which must be a redirect URI of the OAuth client.

## Public website

The marketing site follows the Figma **Web** page and lives in `src/features/site`. It is the app's front
door: `/` is the website, the app itself is under `/app` (guests opening `/app` are sent to sign in).

| Path | Page | What it does |
|---|---|---|
| `/` | Home | Hero with the 3D office, how it works, lateness, recordings, links, roles, plans, FAQ, testimonials |
| `/features` | Features | The six parts of Cirvo (anchors `#attendance`, `#recordings`, `#access`) and a details comparison |
| `/about` | About | Numbers, story, values (pick one to read it), team (`#team`) |
| `/pricing` | Pricing | Monthly / yearly switch (yearly = 2 months free), plan cards, comparison table |
| `/security` | Security | How data is protected (`#protect`), report a problem by email |
| `/help` | Help | Search over the guides, filter by topic, most read, open a guide in place |
| `/contact` | Contact | Form → `POST /contact`; field errors from the API shown on their fields |

- **Shell.** `SiteLayout` (header, footer, scroll to top or to `#anchor` on navigation, tab title per page).
  Signed-in visitors see **Open app** instead of Sign in / Start free.
- **Arabic and dark mode.** The header switches language (Arabic is right to left) and theme. The theme is
  scoped to the website (`.site` / `.site.dark` colour variables in `index.css`, used as `bg-site-*`,
  `text-site-*`); it follows the system the first time and is remembered in `localStorage` `cirvo.site-theme`.
- **Text** is in `i18n/locales/{en,ar}/site.json`. Plans and prices are in `features/site/plans.ts`
  (static until billing). The office picture is `src/assets/marketing/office.webp` (60 KB).
- **Contact form.** Name, organization, phone, email, team size, message. A hidden `website` field is a
  honeypot for bots. The API stores the message, emails sales and limits sending to 3 a minute.
- **Placeholder copy.** Customer logos, testimonials, numbers and team names come from the design and must
  be replaced with real ones before launch. Careers, Privacy and Terms point to the closest section for now.
- **Tests.** `features/site/**/*.test.tsx` (navigation, Open app, Arabic + dark mode, About values, Contact
  form with API errors, Help search and topics, yearly prices) and `e2e/site.spec.ts` (home → pricing →
  sign up, contact, language and theme remembered after reload, phone menu).

## Progress

| Phase | Status |
|---|---|
| 0 — Foundation (tooling, i18n/RTL, API client, tests, CI) | ✅ Done |
| 1 — Authentication screens (sign in, register company, reset password, guards, platform review) | ✅ Done |
| 2 — Dashboard shell, members & invitations, preferences, audit log, invitation link | ✅ Done |
| 3 — Rooms, access rules, access links, guest entry, passwordless and private links | ✅ Done |
| 4 — Schedules calendar, New schedule, session actions, holidays & absences, My sessions / My schedule | ✅ Done |
| 5 — Today's attendance (adjust, CSV), Students' attendance (request edit), My attendance | ✅ Done |
| 6 — Admin overview, My day (mentor / student), Reports with charts, CSV and email schedules | ✅ Done |
| 7 — Messages: channels and direct messages, unread badge, edit / delete, channel management, live updates | ✅ Done |
| 8 — Virtual office: 2D map (PixiJS), avatars, movement, online list, status, connection states | ✅ Done |
| 9 — Audio, video & screen sharing: conversations nearby and in meeting rooms, camera tiles, speaking rings, controls | ✅ Done |
| Website — Home, Features, About, Pricing, Security, Help, Contact (English / Arabic, light / dark) | ✅ Done — awaiting review |

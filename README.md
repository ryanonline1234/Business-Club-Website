# Mitty Business Club — Officer Portal

Member portal for the Mitty Business Club: home dashboard, meetings (public
pages with slides and activities, plus projected QR check-in), attendance history, member roster with an officer
approval queue, and announcements.

Built with **Astro 5** (SSR, no client framework) + **Supabase** (Postgres,
Google OAuth, RLS), deployed on **Vercel**. One app, at
`club-dashboard-astro/` — the legacy Next.js app that used to sit at the repo
root was deleted in the rebuild.

---

## ⚠️ Read this first: the migration ships before the code

The app selects `profiles.status` on every request. Deploying the code before
[`supabase-schema.sql`](supabase-schema.sql) has been applied means that select
errors, `getSession` fails closed by design, and **every user lands on
`/pending` with no way out**. The other order is safe.

The full sequence — including the STEP 0 pre-flight you must read before
anything else — is in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#deploy-order-sql-first-then-code).
Do not deploy from memory.

---

## Access model

Two gates, both enforced server-side:

1. **School Google accounts only** — `@mittymonarch.com` (students) or
   `@mitty.com` (faculty). Anything else is rejected in the OAuth callback and
   the auth account is deleted so a retry with the right account is clean.
   One exception: an *already-approved* profile on another domain keeps its
   access (the grandfather clause — the club's admin uses a personal address).
2. **After-the-fact moderation** — a school account is **approved
   automatically at signup** (owner decision, 2026-08-12) and goes straight to
   the dashboard. Officers moderate afterwards: declining from `/members`
   flips the account to `rejected` and locks it out, and that sticks on every
   later sign-in.

Three roles: `member`, `treasurer`, `admin`. "Officer" means an **approved**
admin or treasurer — and since 2026-09-15 treasurer and admin are **one
capability tier**, so the role values are titles rather than permission
levels. Every officer can manage roles, approvals, events and content. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#the-guard-layer).

---

## Quickstart

```bash
cd club-dashboard-astro
npm install
```

Create `club-dashboard-astro/.env`:

```env
PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
PUBLIC_SUPABASE_ANON_KEY=<anon key>
SUPABASE_SERVICE_ROLE_KEY=<service role key>
AUTH_SECRET=<openssl rand -base64 48>
SITE_URL=http://localhost:3000
```

All five are **required** — the app validates them at boot
(`src/lib/env.ts`) and refuses to start with any missing, rather than run
with forgeable QR tokens or a broken OAuth flow.

```bash
npm run dev
```

Open http://localhost:3000 — you'll be redirected to `/login`.

> **Local dev talks to the real Supabase project.** There is no local database
> and no seed script; anything you create locally is production data. Use a
> second Supabase project if that matters.

Full setup (Supabase project, Google OAuth, Vercel) is in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Documentation

| Doc | What's in it |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Request flow, the guard layer, env validation, the two Supabase clients, QR check-in, the design system |
| [docs/API.md](docs/API.md) | Every endpoint: method, guard, request body, responses, CSRF behavior |
| [docs/DATA-MODEL.md](docs/DATA-MODEL.md) | Tables, the approval migration, RLS policies, the signup trigger |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Env vars, deploy order, the SITE_URL cutover, and the auth bugs that have already bitten this project |
| [docs/STATE.md](docs/STATE.md) | Where the project is today and what to do next — **start here** |
| [docs/KNOWN-GAPS.md](docs/KNOWN-GAPS.md) | What the rebuild fixed, what's still open, accepted trades |
| [docs/REBUILD-PLAN.md](docs/REBUILD-PLAN.md) | The rebuild spec this code implements, with status |
| [docs/ABOUT-CONTENT-GUIDE.md](docs/ABOUT-CONTENT-GUIDE.md) | How `/about` turns database rows into "the record," and what good recaps/captions/bios look like |
| [docs/MEETINGS-ARCHIVE-SCOPE.md](docs/MEETINGS-ARCHIVE-SCOPE.md) | Built 2026-10-01 (caption editing not yet): the meetings list + per-meeting pages with slides links, the iPad photo-upload fix, and the owner decisions behind them |

---

## Pages

| Route | Guard | Notes |
|---|---|---|
| `/` | approved | Home: greeting, next event, latest announcements, club figures; officers also see the approval-queue nudge and shortcuts to the join QR and add-by-email |
| `/about` | **public** | The club's front page: the next (or latest) meeting, every meeting linked to its public page with recaps and photos, the public games from those meetings, and who runs it (officer names for signed-in members only; a count signed out). Shares `layouts/PublicLayout.astro` (Bricolage Grotesque, the cobalt bar-chart city on a canvas behind the text, the bento tiles, the motion script) with `/login`, not the portal's Warm system |
| `/login` | public | Google sign-in; fixed error copy keyed by `?error=`. Where a signed-out visit to `/` lands; links to `/about` |
| `/pending` | any session | Waiting room: pending / declined / server-error states |
| `/calendar` | none (redirect) | **Retired 2026-10-26.** Only redirects old links: `?event=<id>` → that meeting's page (`&present=1` opens Present there), `?new=1` → the New meeting form, anything else → `/meetings` |
| `/attendance` | approved | Officers see the club log (with Remove), turnout, **meeting sheets** (a date-named PDF per meeting: attendees, emails, check-in times) and **check someone in** by email, which creates an account for someone who has none; members see **only their own** history |
| `/meetings` | **public** | The **Meetings** tab (it replaced Calendar): every upcoming meeting (and upcoming deadline), then past meetings by school year, each with Slides / Activity / photos / Recap chips. Signed in, members also see locations and "✓ You were there"; officers see check-in counts, "No recap / No photos" flags, and the **New meeting** form (end = a same-day time; blank = midnight; past dates fine; `?new=1` opens it) |
| `/meetings/[id]` | **public** | One meeting's record: title and time, **slides link**, activities, recap, photos — for anyone with the link. Signed in, members also see the location, description and their check-in. Officers run and edit it **here** — **Present check-in code** (full-screen projected QR, auto-refreshing, with a live check-in count; `?present=1` opens it), Edit details (every field + slides), **Cancel meeting**, Recap, Photos (shrunk on-device before upload), the attendance PDF — and see officer-only activities |
| `/activities/<slug>/` | public or officer | A meeting activity served from `src/activities/` (registry: `src/lib/activities.ts`). `website-hunt` is public (the team game, no answers); `website-lab` is officers-only (presenter view with the answer key); `vegas-on-a-budget` is public (team guide + team sheet) and `vegas-presenter` officers-only (holds the Over/Under answers); `semester-review` is officers-only (the review game, answers in its `questions.js`). Signed-out officers are sent to sign-in and come back |
| `/members` | approved | Roster with check-in counts; emails, approval queue, role select and add-by-email are officer-only. `?add=1#add-members` opens the add-by-email panel |
| `/announcements` | approved | Server-rendered feed; officers compose and delete |
| `/checkin?token=…` | public | QR landing page. Checks a signed-in member in **automatically** (no tap) and says so with a ✓; reopening it shows "You're checked in" instead of a button — even after the 15-minute code has expired (someone with no check-in gets the details-free "invalid" page). Sign-in round-trips back to the scan via `?next=` |
| `/join` | public | The permanent recruiting QR — printable and projectable; points at `/about`. Officers reach it from the home dashboard |

"approved" means `requireApproved`: signed in with `status = 'approved'`.
School accounts get that at signup; an officer decline revokes it. Officer
*controls* are rendered server-side only for officers (never CSS-hidden) —
and not at all while an officer has "view as student" on.

## Scripts

Run from `club-dashboard-astro/`:

```bash
npm run dev      # astro dev — localhost:3000
npm run build    # astro build — emits .vercel/output
npm run preview  # serve the production build locally
```

There is no test suite and no lint script; `npm run build` is the only
pre-merge check. There is no root `package.json`.

## License

MIT — see [LICENSE](LICENSE).

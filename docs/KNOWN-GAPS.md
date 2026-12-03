# Known Gaps

Things that are open, accepted, or half-built — written down so nobody
rediscovers them the hard way, and so the security work above doesn't imply
the problems are solved. Severity is a judgement call for a high-school club
portal, not a generic risk rating.

The rebuild closed most of the old list; [what it fixed](#what-the-rebuild-fixed)
is at the bottom for the record.

---

## Operational — the ones that bite next

### Migration steps verified, and one still unproven

The rebuild is **live** at `https://mittybusinessclub.vercel.app`, and `main`
now points at the same commit as `rebuild/mbc-portal` — the earlier
"push to main would deploy the old app" hazard is closed.

- **Verified applied**: `status`, `approved_by`, `approved_at`,
  `is_school_email()`, `is_approved/is_officer/is_admin()`, and the RLS rewrite
  (proved via an anon read of `categories` returning 0 of 4 rows). **Not
  verifiable from outside**: STEP 6 indexes, STEP 7's `on delete cascade`, the
  STEP 10–11 trigger, STEP 13b. **STEP 7 is now confirmed applied** — a
  2026-09-15 create-then-delete probe against production showed the profile row
  cascade-deleted with its auth user, which only happens with the cascade in
  place. The STEP 10–11 trigger is confirmed too: the same probe produced a
  profiles row with status `approved` without the app touching it.
- **STEP 10 changed on 2026-08-12** (auto-approval — see
  [the new entry below](#any-school-google-account-walks-straight-in)). A
  database migrated before that date still runs the trigger that creates
  school signups `pending`. Re-paste STEP 10 and STEP 19 of
  `supabase-schema.sql` as one block (idempotent, safe any time, either order
  relative to the code deploy); until that runs, new school signups keep
  landing on `/pending` while the login copy promises instant access, and
  STEP 19 is what clears anyone the old trigger already parked in the queue.

### Local dev and production share one database

No local Supabase, no seed script — `npm run dev` points at whatever project
`.env` names, so **every local experiment mutates real club data**. This is now
sharper than it looks on paper: the app is live and officers may be using it.
Stand up a second Supabase project before the next stretch of feature work.

### No tests, no CI, no lint — and the last two bugs prove the cost

No suite, no runner, no Actions. Both production failures found after deploy
were things a smoke test would have caught in seconds: every mutating request
with no content-type returning 403, and a malformed session cookie 500ing
`/login`. The guard layer, the migration's lockout guards, and the CSRF path
are exactly what deserves tests.

### `SITE_URL` and preview deployments

A single static origin. The CSRF origin check deliberately also accepts the
request's own origin, so API mutations work on previews — but OAuth
`redirectTo` uses `SITE_URL`, so sign-in from a preview lands on whatever
origin `SITE_URL` names. Accepted for now; per-environment `SITE_URL` values
are the fix if preview auth ever matters.

---

## Security — accepted trades, still true

### The QR token is a shared bearer secret

**Severity: medium, accepted.** The projected QR encodes a signed token that
is valid for anyone who holds it: a member in the room can photograph it and
forward it to an absent friend, who checks in from anywhere. The rebuild cut
the blast radius (15-minute TTL, officer-only minting, session-only identity,
event-window checks, `jti` in the logs) but did **not** eliminate it — that
would take per-member tokens or proximity proof, which is over-engineering
for a club meeting. Since 2026-09-30 `/checkin` checks in automatically on
load, so opening a forwarded link while signed in is enough — no tap. Same
exposure, one step shorter; accepted with the owner's choice of automatic
check-in. Do not lengthen the TTL to make projection more
convenient; the auto-refresh in Present mode exists so the short window costs
nothing.

### The last-officer guard is not atomic

**Severity: low.** Both member endpoints count approved **officers** (admin +
treasurer — one tier since 2026-09-15) and then write; two officers
demoting/declining each other in the same instant could both pass the count. There is no transaction available through PostgREST — a
DB-level constraint would be the real fix. For a club with a handful of
officers clicking buttons, the window is not worth a migration. Do not read
the guard as an airtight invariant; it exists to stop the *ordinary* lockout.

### Any school Google account walks straight in

**Severity: medium, accepted — an explicit owner decision (2026-08-12).**
School-domain signups are auto-approved at creation ("security feels too
strict" — the approve-first queue shipped, was used, and was deliberately
relaxed). Consequence: the domain fence is the only gate, so a compromised,
shared, or borrowed `@mittymonarch.com` / `@mitty.com` Google account gets a
working member session the moment it signs in — no human looks first. The
remedy is after-the-fact: an officer decline flips the account to `rejected`
and locks it out, and the rejection sticks because the callback never
rewrites status on a returning login. The queue UI on `/members` stays for
exactly this. One operator rule follows: a manual suspension in the Supabase
table editor must set `rejected`, **never** `pending` — STEP 19 of
`supabase-schema.sql` approves every school row at `pending` on each
re-paste, so a hand-parked `pending` account silently comes back. Reinstating the gate is a deliberate reversal, not a cleanup:
STEP 10 back to writing `pending`, the callback insert in
`api/auth/callback.ts` to match, the login/pending copy, and this entry —
all in the same change.

### The grandfathered admin vs STEP 9

**Severity: structural.** The founding admin row is a personal (non-school)
address that keeps access through the grandfather clause in the OAuth
callback (the club now has other officers on school accounts, but that row
still exists and is still an approved admin). Consequences: the DB-level domain constraint (STEP 9) must
never be applied while that row exists, and the domain rule for that account
is enforced in exactly one code path. If the admin ever moves to a school
account, apply STEP 9 and delete this entry.

### `/about`'s select lists are a privacy boundary — do not widen them casually

**Severity: structural.** `/about` is a public page that reads through
`supabaseAdmin` with no gate at all (`/login` and `/join` read nothing;
`/checkin` reads one event's `title, start_time, end_time, location` only after
a signed QR token verifies; the meeting pages are covered below), and
`supabaseAdmin` can see everything. What keeps it safe is that its queries
name only the columns the public may see:

- `events` → `id, title, start_time, category, recap` (never `created_by`,
  `location` or `description`); `id` is rendered only as a `/meetings/<id>`
  link, the same ids `/meetings` already lists
- `photos` → `storage_path, caption, event_id` (never `uploaded_by`)
- `profiles` → signed out, a **count** of approved officers and nothing else.
  `name, role, bio` of approved officers load only for an approved signed-in
  member (2026-12-02 lockdown: no student names readable signed out). Never
  email, never member rows, never member counts, never attendance. Because
  the page varies by session it is sent `private, no-store`, never CDN-cached

### Robots, noindex and the shared Supabase project (2026-12-02 lockdown)

**Severity: informational.** `public/robots.txt` disallows every crawler and
names the AI ones; every page sets a `noindex, nofollow` robots meta;
`src/middleware.ts` adds `X-Robots-Tag` to every server response and
`vercel.json` sets it for static files. These are requests that well-behaved
crawlers honor, not access control: sign-in, the page select lists above and
RLS are the protection.

The Supabase project is **shared** with other apps (archived FitTrack tables,
Scratchy's `scratchy` schema and `scratchy_screenshots` bucket), and
Scratchy's client bundle ships the anon key, so treat the anon key as public.
Checked 2026-12-02 with that key: every club table returns zero rows,
`club-photos` lists nothing. FitTrack's migration had added a
`profiles_owner` policy that let any signed-in Supabase user write their own
profiles row (self-approve, or delete and re-insert as admin); STEP 22 in
`supabase-schema.sql` drops it. Before adding any policy to a club table,
check that another app's migration has not already added one.

**The meeting pages are public too (owner decision, 2026-10-26)**, so that a
meeting's slides and activities open without signing in. For a visitor who is
not signed in and approved, their selects are the same kind of boundary:

- `/meetings` → `events: id, title, start_time, end_time, category`, plus
  `recap`, `slides_url` and `photos(count)` (never `location`, never
  attendance)
- `/meetings/[id]` → `events: id, title, start_time, end_time, category,
  status, recap, slides_url` (never `description`, `location`, `capacity`
  or `created_by`), plus that meeting's photos; no `attendance` or `profiles`
  read at all
- **`slides_url` is public** since 2026-10-26 (it was members-only from
  2026-10-01). A deck shared "Mitty only" still sends a non-member to a Google
  login wall, which is Google's sharing setting, not ours; the Edit details
  hint tells officers to share as "Anyone with the link". `/about` still does
  not select it — it has no place to show it.

Adding a column to one of those selects, or loosening the officers filter, is
a privacy decision, not a refactor — the page headers in
`src/pages/about.astro` and `src/pages/meetings/*.astro` say the same thing. The DB mirrors the boundary:
STEP 18's column-level grant keeps `photos.uploaded_by` unreadable under the
anon key even though the photo rows themselves are public.

### Attendance PDFs carry members' emails off the site

**Severity: low, accepted.** `GET /api/events/:id/attendance.pdf` is
officer-only and `no-store`, and `/attendance` warns officers the file has
emails on it — but once downloaded, the PDF is a file on an officer's device
and can be forwarded anywhere. The owner asked for name, email and check-in
time (2026-09-30). If that ever needs tightening, dropping the email column
in `lib/attendance-pdf.ts` means the header label in `tableHead()`, the row
draw, and `COL.email`/`NAME_W`/`EMAIL_W` (so names get the width), plus the
README, `docs/API.md` and `/attendance` copy that promise emails. Email is
also the only identifier on a row whose name is empty ("—") or prints as
"?", so something else would have to identify those rows.

### A deleted photo can outlive its delete in caches, briefly

**Severity: low, accepted.** Supabase serves public-bucket objects through a
CDN, and `/about` itself is CDN-cached (`s-maxage=60,
stale-while-revalidate=600`). `DELETE /api/photos/:id` removes the row and
the object, but a cached copy of the bytes can keep serving until TTLs run
out. Uploads set `cache-control: max-age=300`, so the object-cache ceiling is
~5 minutes (plus up to ~11 minutes of the stale page still linking the URL,
which by then 404s or serves from a dead cache entry). These are photos of
students, so takedown latency matters: accepted at ~minutes, would not be
accepted at the Supabase default of 1 hour. If instant takedown ever matters,
Supabase's "purge CDN cache" is the manual lever.

### Service role is the only database identity

**Severity: structural — by design, but know what it costs.** Every query
runs through `supabaseAdmin`, which bypasses RLS. The rebuilt policies are
truthful and approval-aware, but they gate nothing the app does — **the guard
at the top of each route is the only access control on the hot path.** Forget
the guard in a new endpoint and there is no second line of defence. This is
why `lib/auth.ts` is the only place checks may live.

### One guard ignores the student preview — on purpose

**Severity: low today, sharp if it spreads.** `apiRequireActualOfficer_previewToggleOnly`
in `lib/auth.ts` is the single guard that a previewing officer still passes: it
checks `actualIsOfficer`, the real profiles role, which the "view as student"
preview never downgrades. Every other role guard checks the effective role and
therefore fails closed while previewing.

It exists because `apiRequireOfficer` cannot guard the preview toggle. With the
preview on, `isOfficer` is false, so `apiRequireOfficer` would 403 the exact
request that turns the preview OFF and strand the officer in student view with
no way back but hand-clearing an HttpOnly cookie.

**`POST /api/preview` is its only legitimate caller.** Using it on any other
endpoint silently un-does the preview for that route — the build passes, the
route works, and the officer keeps a privilege they believe they dropped. That
is a review failure, not a runtime one; nothing catches it. The `_previewToggleOnly`
suffix is deliberately ugly so it cannot be picked out of autocomplete beside
`apiRequireOfficer` without noticing. If a second legitimate caller ever appears,
argue it here first.

---

## Half-built and dead-column inventory

Schema features with no code behind them. All inherited; none regressed.

| What | State |
|---|---|
| `events.password` | Dead column. The create endpoint silently ignores a `password` key; nothing reads it. Kept because dropping a column is irreversible. If password check-in is ever built, hash it |
| `events.capacity` | Validated positive on create and displayed on the meeting page, but check-in never compares attendance against it |
| `events.status = 'completed'` | Allowed by the check constraint, set by nothing. Events are `active` until cancelled |
| `attendance.qr_data` | Never written |
| `attendance.method = 'password'` | Allowed value, unreachable — QR check-in writes `'qr'` and officers' check-in by email writes `'manual'` |
| `audit_logs` | Full table + officer read policy, zero writes. Role changes and approvals log to the Vercel function log (`console.info` with actor/target ids) instead — ephemeral, but currently the only trail |
| Finance tables (`categories`, `transactions`, `budgets`) | Retained, read by nothing, UI cut. Re-enabling treasury is a page, not a migration. `budgets.spent` is still a lie (never incremented) if that day comes — derive it at read time |

---

## Smaller code truths

### `GET /api/auth/signout` still exists

The UI signs out via POST forms, but GET is still exported for direct
navigation and old links, hardened by `checkSafeNavigation` (Sec-Fetch-Site
catches the `<img src>` trick that carries no Origin header). Removing GET is
fine once nothing links it; keep the check if it stays.

### `/about`'s photo budget is global, not per-event

`/about` fetches the 80 newest photo rows and joins them to the 12 events it
shows. Under 80 total photos (a season or two of club life) this is exact.
Past 80, older photos of a still-shown event silently drop while newer
unattached photos consume the budget. Revisit when the club actually exceeds
~80 photos: query photos `in (shown event ids)` plus a separate unattached
query instead of one global fetch.

### The recap/photo APIs accept cancelled past events

`PATCH /api/events/:id/recap` and `POST /api/photos` check that the event
exists and is past, not its status — so the raw API will happily save content
against a cancelled event that `/about` will never show. Harmless (the
content is simply invisible, and `/meetings/[id]` treats a cancelled meeting
as not found, so no officer reaches the editor through the UI), but if an officer
ever reports "my recap isn't showing", check the event's status first.

### No pagination anywhere

`/announcements` renders the latest 50; the officer attendance log fetches
the latest 400 and says so when capped; the roster loads everything, and
`/meetings` caps at 500 and says so. Fine at club scale; the first thing to revisit if any table grows
past a few hundred rows.

### Mutations reload the whole page

Every client script does `location.reload()` after a successful fetch.
Deliberate — the pages are server-rendered and the reload re-runs the
frontmatter — but it's the pattern to replace first if interactions get
heavier.

### `announcements.author_name` goes stale

Denormalised snapshot taken at post time; survives author deletion, keeps the
old name after a rename. The byline's *role* tag, by contrast, is looked up
live. Deliberate, just know it.

---

## What the rebuild fixed

For the record — these were the old KNOWN-GAPS and security-fix list, all
closed on `rebuild/mbc-portal`:

| Old gap | Fix |
|---|---|
| Check-in impersonation (`member_id` from the body, endpoint public) | Identity is always the session; endpoint requires an approved session; `member_id` in a body is logged as a probe |
| Unauthenticated QR minting (`GET /api/events/:id/qr`) | Officer-gated, `no-store`, refuses closed/cancelled events |
| Unauthenticated read endpoints (`/api/events`, `/api/announcements`) | Deleted outright, with the other unused list endpoints |
| Stored XSS via `innerHTML` on announcements/calendar (treasurer→admin escalation) | All rendering is server-side and escaped; client JS never builds HTML from data |
| `getSession` failed **open** (missing profile → valid member session) | Fails closed to `pending`; `profileState` distinguishes blip from decision |
| Empty `AUTH_SECRET` silently signed forgeable tokens | Boot-time env validation refuses to start |
| Supabase error text leaked into redirect URLs (`&detail=`) | Fixed error-code set; detail only in the function log |
| No CSRF defence beyond `SameSite=lax` | Origin/Sec-Fetch-Site check in the shared guards; signout GET covered too |
| No last-admin guard | Both member endpoints refuse the write that empties the officer bench — admins and treasurers, one tier since 2026-09-15 (with the atomicity caveat above) |
| 4-hour bearer QR tokens | 15 minutes + pinned algorithm/issuer/audience + auto-refresh |
| Calendar bucketed days on UTC (evening events on the wrong day) | Pacific-local day keys everywhere |
| Attendance log shown club-wide to every member | Members see only their own history; emails render officer-only |
| Hardcoded "Spring 2026" term label | Derived from the Pacific date |
| RLS policies stale and recursion-prone; treasurers couldn't read profiles | Rewritten on security-definer helpers, approval-aware, plus the role-change guard trigger |
| The dead Next.js app at the repo root | Deleted (60 files); `vercel.json` posture unchanged |

### A malformed session cookie used to 500 every route

**Fixed, recorded because the failure mode was invisible.** `@supabase/ssr`
stores the session as `base64-<b64>` and decodes it with a strict UTF-8
decoder; non-UTF-8 bytes threw `Invalid UTF-8 sequence` from inside
`getUser()`, an unhandled rejection that 500s the route — including `/login`
and `/api/auth/signout`, the two pages a user needs to recover. The realistic
trigger is not tampering: Supabase chunks large sessions across
`…auth-token.0` / `.1`, and a browser evicting one chunk produces exactly this.

`isDecodableAuthCookie()` in `lib/supabase.ts` now drops such a cookie at our
own boundary, degrading the request to "signed out", which every route already
handles. Do not remove it, and do not widen it beyond `sb-*` + `base64-` — the
PKCE verifier cookie must pass through untouched.

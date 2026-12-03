# State

Where the project is **right now** and what to do next. Overwrite this file in
place; do not append history to it — history lives in git and
[REBUILD-PLAN.md](REBUILD-PLAN.md).

_Last refreshed: 2026-12-02 (after the lockdown deploy)._

---

## Live

| | |
|---|---|
| Production | <https://mittybusinessclub.vercel.app> |
| Vercel project | `mitty-business-club` (team `ryanonline1234s-projects`) |
| Repo | `ryanonline1234/Business-Club-Website` (renamed 2026-08-13 from `Business-Club-Finance-Helper`) |
| Branch | `rebuild/mbc-portal` — **identical to `main`**; deploys go out from either |
| Schema | `supabase-schema.sql` STEPs 0–20 applied (STEP 20's `events.slides_url` confirmed present 2026-10-26). **STEP 21** (manual check-in: `attendance.method` allows `'manual'`, new `checked_in_by`) applied 2026-11-11, before its code deployed. **STEP 22** (drop the archived FitTrack app's `profiles_owner` policy, a privilege-escalation hole) applied 2026-12-02 via the Supabase MCP, before the deploy; confirmed gone from `pg_policy` |

The app is in real use. As of 2026-10-26: **116 profiles** (5 officers), 2 real
meetings (Sep 30 and Oct 14, 2026; plus 2 cancelled tests; the owner created
the 3rd, Oct 27 2:40–3:40 PM, on 2026-10-27), 50 check-ins,
0 announcements, 0 photos, 0 recaps, and **no slides links set** on either
meeting. 55 of the profiles
profiles were pre-registered on 2026-09-25 from the "Business Club Attendance
26/27" sheet (both tabs; 20 more people on it had already signed in) — by a
one-off service-role script that mirrors `POST /api/members/invite` exactly
(auth users tagged `invite_source: 'Business Club Attendance 26/27'`). One
entry was held back: `ishabose@mittymonarch.com` has no grad year, and every
real student address in the database has one. It is fully built and **empty of content** — that gap
is the main thing standing between the site and being worth showing people.

**Add-by-email (the UI) had never been used** as of 2026-09-25. The owner
asked for it again, not knowing it existed. Two likely reasons: its toggle
was a bare uppercase label (no arrow, no button look) that reads as a heading,
and the function logs show *an* officer entering "view as student" just
before visiting `/members` — the logs don't name which officer, so that part
is unconfirmed. 2026-09-25: it is now linked from the home
dashboard (`/members?add=1#add-members` opens it) and its toggle looks like a
button. If an officer says an officer feature is missing, check for the gold
"Viewing as a student" banner first — in the function logs,
`POST /api/preview 200` = *some* officer entered the preview, `303` = left it.

## Lockdown and new front doors (2026-12-02) — live

Owner request: "ensure nothing is scrapeable/accessible from the web" and
modernize the landing/about page with a different font, kept "flashy and
impressive with animations".

- **Lockdown audit.** Signed out, every API route answers 401/403, officer
  activities redirect to `/login`, and the anon key (public: Scratchy's
  client bundle ships it) reads zero rows from every table. One real hole:
  the archived FitTrack app had added `profiles_owner` (FOR ALL,
  `id = auth.uid()`) to our `profiles`, so any Google account could
  self-approve or delete-and-reinsert itself as admin through the REST API.
  STEP 22 drops it; no sign it was ever used. Details:
  [KNOWN-GAPS.md](KNOWN-GAPS.md#robots-noindex-and-the-shared-supabase-project-2026-12-02-lockdown).
- **No indexing.** `robots.txt` (AI crawlers named), robots meta on every
  page, `X-Robots-Tag` from middleware (checked locally on pages, API,
  activities, redirects) and from `vercel.json` for static files (unverified
  until deployed).
- **Officer names members-only.** `/about` shows names, roles and bios only to
  an approved signed-in member; signed out it shows the officer count.
  Meeting pages and slides stay public (2026-10-26 decision, unchanged).
- **Redesign (final, owner's pick of three comps, commit `08ab732`).**
  `/about` and `/login` share `layouts/PublicLayout.astro`: a cobalt ground
  with an isometric bar-chart city on a fixed canvas behind the text (bars
  breathe, swell yellow under the pointer, lift away on scroll), Bricolage
  Grotesque (self-hosted), and on `/about` a bento grid of tiles. One look in
  both OS themes. Reduced motion: one still frame; no JS: every tile visible.
  The earlier same-day Mona Sans/gold version (`83bb337`, `21ad100`) shipped
  first and is superseded. The three comps (standalone HTML) are in the
  side-session notes folder, `mbc-site-2026-12-02/comps/`.
- **Officers on `/about`** are approved admin/treasurer rows with a student
  (@mittymonarch.com) address: the owner's personal gmail admin no longer
  shows as a second him. **Freyaa Chawla** (freyaachawla27@mittymonarch.com)
  was pre-registered 2026-12-02 on the owner's request, exactly as
  add-by-email does it, and made `admin` like the other officers; she has
  not signed in yet, and her Google name replaces "Freyaa Chawla" when she
  does. Officers are now 6 students plus the owner's gmail.

Shipped 2026-12-02 on the owner's OK: STEP 22 applied first, then
`c088495` pushed to `main` and `rebuild/mbc-portal` (live ~42s later).
Checked in production signed out: `robots.txt` served, `X-Robots-Tag` on
pages, API, activities, redirects AND static files (so `vercel.json`'s
header works with this build), `/about` sends `private, no-store` and
renders no names or emails, officer activities and `/members` redirect to
`/login`, write APIs answer 401; both pages render in Mona Sans with no
overflow or console errors at phone and desktop, light and dark. Not yet
seen: `/about` signed in on production (checked locally with a temporary
fake member session, removed), and the motion on a real phone. The
bar-chart city version and the student-only officer list went live
2026-12-02 (`268aa5d`, ~48s after the push); checked in production signed
out: "6 student officers" with no names, the city and Bricolage load, every
route's guard and robots header unchanged.

## What exists

Public meetings + activities (2026-10-26): `/meetings` and `/meetings/[id]`
are **public** — anyone with a meeting's link sees its title, time, **slides
link** and **activities**, plus recap and photos; signing in adds location,
description and check-ins, and officers keep every edit control. Meeting
activities are served from the site at `/activities/<slug>/` instead of
Claude artifacts: **Website Hunt** (public — the team game, no answers) and
**Website Lab** (officers only — the presenter view with the answer key),
both attached to the Oct 14 meeting. 2026-10-27: **Vegas on a Budget**
(public — player's guide + one-phone team sheet) and its **presenter page**
(officers only — Over/Under answers, Wheel of Life, leaderboard) attached to
the Oct 27 "3rd Business Meeting"; copied from the `Cloud` repo's `vegas/`,
with Bungee self-hosted. Same day, before the meeting: the newest phone dropped
to ★★ (so the cheapest legal budget is the sensible one, not "finance the
newest phone"), Over/Under bets capped at 100 chips, a 30-second gist on the
team pages, and host steps on the presenter page so officers can run it
without the owner. `game.js` is loaded as `game.js?v=2` because public
activities are cached with stale-while-revalidate; bump the `v` whenever
`game.js` changes. 2026-11-10: **Semester Review** (officers only, it holds
every answer) attached to the Nov 11 "4th Business Meeting", whose slides are
the Queen of Apostles teaching-volunteer deck: a projected game-show board with
one column per fall meeting, every team answers every clue, host-run scoring
with Undo, and a Final Bet. Its clues live in `questions.js` so next year's
officers can swap them; source is the `Cloud` repo's `semester-review/`.

The owner is deliberately compiling this year's meeting material (slides
linked on each meeting page, activities as code here) as a base for next
year's meetings after the seniors graduate. Keep each meeting's material
findable from its meeting page. Registry: `src/lib/activities.ts`; how
they're served and why they're code, not uploads:
[ARCHITECTURE.md](ARCHITECTURE.md#meeting-activities), AGENTS.md invariant 11.

Check someone in by email (2026-11-11, owner request): on `/attendance`,
officers pick a meeting and type emails people wrote on the board (after the
meeting is the main use; there is no closing time). Someone with no account
gets one, made exactly as add-by-email does (shared `src/lib/member-invite.ts`),
so the check-in is already on it when they first sign in with Google. Rows
are `method: 'manual'` with `checked_in_by`, show "By officer" on the PDF and
"Officer" in the log, and the log has a Remove button per check-in. Schema
STEP 21 (applied 2026-11-11). Tested live with the owner's own account on
the Oct 27 meeting, then removed: net zero rows.

Calendar retired (2026-10-26, owner decision — it felt awkward): the
**Meetings** tab replaces Calendar in both navs. `/meetings` lists every
upcoming meeting (and upcoming deadline), then past meetings, and holds the
officers' **New meeting** form; each meeting page runs **Present check-in
code** in place (`components/PresentLayer.astro`) and has **Cancel meeting**.
The month grid is gone. `/calendar` only redirects old links (`?event=`,
`&present=1`, `?new=1`). Officer screens were checked locally with a
temporary dev-only fake session (removed): Present opens, polls and closes;
the server refused the code because the Oct 14 meeting is over (expected); the
cancel confirm opens and closes. A live check-in with a real code at a
meeting is still to do.

Meetings archive (2026-10-01): `/meetings` lists every meeting (upcoming,
then past by school year); `/meetings/[id]` is each meeting's record —
details, a slides link (Google Slides/Docs/Drive), recap, photos — and the
ONE place officers edit it. Photos are shrunk on the device before upload, so iPad camera photos
work.

Events (2026-10-01): officers can **edit** an event in place (Edit details on
the meeting page — check-ins, recap and photos stay attached). Meetings **end the
day of**: the form's End is a same-day time pre-filled to start + 1 h, and a
blank end means midnight — never open-ended. All start/end/check-in rules live
in `lib/event-time.ts`. The officer screens had an iPad pass (duplicate month
buttons, the wrapping top bar at 1024px, and 13 other fixes).

Check-in (2026-09-30): scanning the projected QR checks a signed-in member in
**automatically** and shows a ✓ (reopening shows "You're checked in", never a
second button — even after the 15-minute code expires; there's a "Not you?"
on every checked-in screen for shared iPads); Present mode shows a live count that ticks up; members see
their own ✓ / not-yet on the home card and the meeting page; officers
download a date-named attendance PDF per meeting from `/attendance` (Meeting
sheets) or the meeting page.

Portal (signed-in, "Warm & Mobile-First" design): home, Meetings (public, see
above), `/attendance`, `/members` with roster + approval queue + add-by-email,
`/announcements`. Public: `/about` and `/login` (the Mona Sans front doors,
see In flight), `/checkin`, `/join` (the permanent recruiting QR).

Access: Google OAuth, school domains only (`@mittymonarch.com`,
`@mitty.com`), **auto-approved at signup**; officers moderate after the fact.
Treasurer and admin are one capability tier (2026-09-15) — the role values are
titles now, not permission levels.

## Next actions

These are choices, roughly in the order that pays off. Open from the
2026-12-02 audit, each awaiting the owner: the `/members` roster shows every
member's name and email to any signed-in student (rec: officers only); the
Scratchy's `scratchy_screenshots`
bucket in this shared project is listable by anyone (rec: lock it down from a
Scratchy session); Vercel Firewall's AI-bot rule would enforce what
`robots.txt` only asks (rec: turn it on).

1. **Paste slides links** into both meetings (meeting page → Edit details),
   shared as "Anyone with the link" now that they're public. Sep 30: the
   "First Business Club Meeting" deck in Drive. Oct 14: the "Website Report
   Card" deck is a Claude Slides artifact — send it to Google Slides first.
2. **Real sign-in checks of the 2026-10-26 changes.** Verified signed out
   (public pages, Hunt end to end, Lab → sign-in redirect, traversal probes)
   and with a local fake officer session (officer meeting page lists both
   activities, Present opens/polls/closes, New meeting form, cancel confirm).
   Still needs a real person: an officer opens the Lab itself, and runs
   **Present at the next meeting** — a live code being scanned is the one path
   not exercised since the calendar moved; a member should see the Hunt but
   not the Lab. Same for the Oct 27 meeting: Vegas on a Budget was checked
   signed out (listed, team sheet runs, fonts load, presenter page → sign-in);
   the presenter page as a real officer is unchecked.
3. **Put real content on `/about`.** One meeting has a recap (the Dec 2
   one); none has photos; no officer has a bio. A recap and a photo or two
   per meeting, and officer bios, fill it out — recap and photos from `/meetings/[id]` now
   (iPad photos included), bios from each officer's own row on `/members`. See [ABOUT-CONTENT-GUIDE.md](ABOUT-CONTENT-GUIDE.md).
4. **Verify on a real iPad** what couldn't be checked from here: photo
   orientation after the on-device shrink, HEIC from the Files app vs the
   Photo Library ([MEETINGS-ARCHIVE-SCOPE.md](MEETINGS-ARCHIVE-SCOPE.md) §7).
5. **A second Supabase project for local dev.** Today `npm run dev` reads and
   writes the live club database. This is the sharpest remaining edge now that
   real members are using the site.
6. **Smoke-test CI.** Both production failures found so far (Astro's
   `checkOrigin` 403s, the malformed-cookie 500) were one-curl discoveries. A
   GitHub Action probing ~8 URLs against a preview deploy would have caught
   both.
7. **Canvas announcements — blocked on access, not code.** Posting to a Canvas
   course is one API call; the gate is whether the club has a course shell and
   whether a student token can create announcements there. Three questions to
   answer before building: the course URL, who may post announcements in it,
   and whether that person can generate an access token. Fallback needing
   nobody's permission: an `.ics` feed off the events table.
8. **Optional, designed but unbuilt:** spoken-code check-in fallback, live
   "who's arriving" panel in present mode, capacity enforcement, `audit_logs`
   writes, `AUTH_SECRET` rotation.

## Where to read next

[ARCHITECTURE.md](ARCHITECTURE.md) (guards, env, request flow) ·
[API.md](API.md) (every endpoint + guard) ·
[DATA-MODEL.md](DATA-MODEL.md) (schema, migration) ·
[DEPLOYMENT.md](DEPLOYMENT.md) (env vars, deploy order) ·
[KNOWN-GAPS.md](KNOWN-GAPS.md) (accepted trades — read before "fixing"
anything that looks broken) · [../AGENTS.md](../AGENTS.md) (invariants).

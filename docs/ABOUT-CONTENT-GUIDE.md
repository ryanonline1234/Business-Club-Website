# /about Content Guide

How the public page ([`about.astro`](../club-dashboard-astro/src/pages/about.astro))
turns database rows into the club's record, and what good content looks like.
Redesigned twice on 2026-12-02; the version that shipped is the owner's
pick of three comps: a cobalt bar-chart city behind the text and a bento
grid of tiles, shared with `/login` through `layouts/PublicLayout.astro`.
The first design came from an external agent
pass (commit `84d8565`), and its placeholder mock still teaches the content
voice below.

**The premise:** every meeting on the page actually happened, and each one
links to its own public page. Content should live up to that: real meetings,
real numbers, real photos.

---

## Section → data source

| Section on the page | Fed by | Officer action |
|---|---|---|
| Hero title and lede | Hardcoded | Nothing |
| Featured meeting tile (ink) | The next active meeting, else the newest past one; its recap's first paragraph | Create the meeting on `/meetings`; write its recap |
| Meeting count tile (yellow) | Past active/completed events this page shows | Nothing |
| One tile per game | `audience: 'public'` activities in `src/lib/activities.ts`, with the meeting each was played at | Add an activity (code, by commit) |
| "Every meeting" tile (one card per meeting, links to `/meetings/[id]`) | Past events, newest first; the card shows the recap's first paragraph, else weekday and time; the meeting's first photo becomes its cover | Write the recap and upload photos on the meeting's page (`/meetings/[id]`) |
| "Around the club" tile | Photos with no `event_id` (tile appears only when there are some) | Upload unattached |
| Who runs it (deep blue) | Signed out: the officer count. Signed-in members: names, roles, first bio paragraph | Each officer writes `bio` on `/members` |
| Sign-in tile (yellow) | Hardcoded | Nothing |

Everything fails soft: pre-migration databases render events/officers minus the
missing columns, never a 500.

---

## What the placeholder mock teaches about content

The mock rendered the page "full" — 14 events, 3 write-ups, 7 photos, 3
officers — and its fake content is a deliberate style guide:

**Recaps** (2 short paragraphs each, never more):
- Open strong — the first letter becomes the drop cap. "Six teams, five
  minutes each, one whiteboard that barely survived."
- Concrete numbers over adjectives: "$40 float," "hot chocolate at $2 outsold
  candy three to one once the sun went down," "the answer filled two
  whiteboards."
- Second paragraph lands an outcome or a callback: "We cleared enough to fund
  the spring speaker series."
- A blank line = paragraph break (each line break starts a new `<p>`).

**Captions** — they render under each photo (2026-12-02 redesign), so keep
them short, dry and specific. The mock's best: *"THE LEDGER. EVERY
DOLLAR, BOTH DIRECTIONS."* / *"PREP TABLE, TWENTY MINUTES BEFORE DOORS."*

**Officer bios** — shown to signed-in members only since 2026-12-02 (no student
names on the public page). The mock's format, worth copying: class year first, then one
personality-forward sentence about what they actually do. *"Sophomore. Counts
every dollar twice. The ledger in the photos above is his handwriting."*
1–3 sentences; longer gets truncated by design pressure, not code.

**Categories** — one word (`Meeting`, `Speaker`, `Fundraiser`, `Showcase`,
`Workshop`); a category other than `Meeting` shows before the date on its row.

**Photos** — everything renders in gold duotone (full color on hover), so
ordinary phone photos land on-palette automatically. Shoot candid and
horizontal; everything crops to 4:3. Upload straight from an iPad or phone —
the meeting page shrinks photos on the device first (longest side 2048px,
location data removed), so the host's ~4.5 MB request limit isn't a problem.
**Never publish AI-generated photos** — the mock's images were props; the
page's entire premise is that the record is real.

**Volume targets** (when the page feels "full" per the mock): ~3 recapped
write-ups on top, any number of compact rows below, ~5–7 photos total with at
least one unattached for the manifesto plate, every officer with a bio.

---

## The six hardcoded brand strings

All in [`about.astro`](../club-dashboard-astro/src/pages/about.astro) — search
for them. Editing these is copywriting, not coding:

1. **Standfirst** — "The student-run business club at Archbishop Mitty…"
2. **Manifesto** — "No hype. / No highlight reel. / Just the record." + the
   italic note under it
3. **Footer headline** — "Come see for yourself."
4. **Seal text** (rotating badge) — "MITTY BUSINESS CLUB ✱ SAN JOSE ✱ THE
   RECORD ✱" — keep ≤ ~46 characters so the circle closes
5. **Tape text** — the `tapeUnit` constant in the frontmatter
6. **Colophon** — "Three inks · two typefaces · zero libraries…"

---

## Engineering constraints (do not trade for content features)

- The frontmatter select lists are a **privacy boundary** — see
  [KNOWN-GAPS.md](KNOWN-GAPS.md). Adding a column to a select on this page is
  a privacy decision, not a refactor.
- Self-contained: no CDNs, no external fonts/images/scripts. Photos come only
  from the `club-photos` Supabase bucket.
- Recaps/bios/captions are plain text, server-rendered and escaped. No HTML in
  content, ever.

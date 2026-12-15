# Project state

_Last updated 2026-12-14._

## Done
- Planning docs (`docs/planning/`), decisions (`docs/DECISIONS.md`).
- Rough-draft site: home, 10 services (incl. power washing), portfolio, service-area map, 20 town
  pages, about, careers, contact, estimate form, admin dashboard preview. Blue theme, the owner's
  logo image, app icon as favicon, Archivo headings.
- **Milestone 1a (Firebase foundation):**
  - `firestore.rules`, `storage.rules`: deny by default; staff need a role + two-step sign-in.
  - `functions/`: `submitEstimate` (validation shared with the form, photo checks from Storage, daily
    limits, EST-YYYY-NNNN numbers, originals copied to a server-only folder, audit log).
  - The estimate form uploads and submits for real when Firebase is configured (draft mode otherwise).
  - Tests: `npm test` (validation) and `npm run test:emulators` (31 tests: rules + end to end), both in CI.
  - Real-browser run on a phone-sized screen against the emulators: request saved as EST-2026-0001.
  - Docs: `docs/FIREBASE_SETUP.md`, `docs/SECURITY.md`, `docs/WISP_DRAFT.md`.

- **Milestone 1b (code done, not yet deployed):** staff sign-in (`/staff/sign-in`) with
  authenticator-app two-step, two-step set-up page with QR code, owner claim and staff-role
  functions, dashboard showing real leads live with a lead detail page (contact, address, answers,
  private photos), automatic deploys of rules + functions from `main` (`.github/workflows/deploy.yml`),
  TOTP switched on by the deploy. Browser-checked against the emulators up to the two-step set-up;
  the code step itself can only be tested on the real project.

- **Portfolio editing (this update):** real photos on the home, work, project, service, town and
  about pages; dashboard Projects & map editor (photos with before/after/progress/crew labels,
  captions, order, town, month, services, featured, publish/hide, delete); browser-side photo
  resizing with metadata removal; Firestore/Storage rules + 6 new rule tests; audit trigger.
  Also fixes the failed first deploy (missing ENFORCE_APP_CHECK value).

- **Live:** site on App Hosting, rules + functions deployed from `main`, owner account claimed.

- **Jobs + checklist system (2026-12-02):** Jobs (Current/Future/Past, #101 numbering, create from an
  estimate request), job page (customer, crew, office-only quote/notes, status with completion blocked
  by unfinished required checklists, checklists with progress bars, activity timeline with staff-only
  notes), checklist runner (tick with who/when, photo-required and value-required checks, measurements,
  quantities, notes, supplies needed/have/to buy/buyer/purchased, per-item assignee, phone camera
  photos, saves each change immediately), checklist templates (10 built-in, create/edit/duplicate/
  delete, reorder items), new crew role. 13 new rule tests.

- **Calendar (2026-12-02):** month view of jobs from start date through estimated completion,
  coloured by status; tap a day to list its jobs; filter by crew member (office); "New job starting
  this day"; list of active jobs with no start date. Crew see only their own jobs. Phone layout
  shows coloured bars per day with the day's jobs listed underneath.

- **Customer portal (2026-12-02):** `/portal` sign-in by emailed link (no passwords), "Your
  projects" (matched by the email on the job), project page with schedule, shared quote and note,
  project details, updates not marked staff only, and messages. Office side: "Customer portal" panel
  on each job (share/update/hide the quote, message thread with replies); timeline entries labelled
  "staff only" or "customer sees". "Customer login" link in the site footer. Tested end to end in a
  phone-sized browser against the emulators.

- **Today screen + new look (2026-12-09):** the dashboard opens on **Today** (today's jobs with their
  checklists, big shortcuts to Checklists / Jobs / Calendar / Leads); leads moved to /admin/leads;
  the 10 built-in checklist templates are saved automatically the first time office staff open the
  dashboard. Website refresh (2026-12-10, to the owner's reference image): white header with a Services
  drop-down and rounded "Get an Estimate" button; photo hero (painter in a Paragon shirt, cut from the
  owner's mockup: replace with a full-size photo when available); icon strip of eight services; "Our
  Work" row with three of the owner's real before/after photos; navy call-to-action band. Rounded
  buttons site-wide; clean navy title bands on Services, Our work, Areas and Contact. The earlier
  brush-stroke and snap-scrolling effects were removed at the owner's request.

- **Priority 1 + 2 of the owner's 2026-12-14 list:** sharper photos (srcset), real interactive map
  (Leaflet), 413 number and draft bar removed, typographic footer wordmark, portfolio note; automatic
  preliminary estimates with an "estimate, not a final price" notice, follow-up choices, accuracy
  tracking (Estimates page), staff test mode, editable pricing and email notifications (Settings).
- **Priority 3:** Today shows today's jobs and checklists, estimate requests waiting (with follow-up
  flags) and the next 7 days; job photos (before/after/in progress) with "create portfolio draft";
  installable staff app with a phone tab bar; sign-in skips straight to the dashboard when already
  signed in.
- **Colour tool (/colors):** customers upload a photo (or use a sample), tap a surface and try about
  60 popular Sherwin-Williams colours, one colour per area, with undo, a "how much to select" slider,
  hold-to-compare and save. Runs entirely in the browser (photos are not uploaded). "Use this color
  in my estimate" fills the estimate notes. Linked from the home page, header and footer. Colours are
  screen approximations, with a note to check a physical chip.

- **Colour tool, smarter (2026-12-15):** on-device recognition (house / deck / room), refuses sky, trees,
  grass, ground, water and roofs, one tap selects every matching part (all shutters, all trim), named
  areas, hover preview, fresh-paint rendering that hides peeling.
- **Estimates, nicer (2026-12-15):** quick starting price inside the colour tool with "Get a More Accurate
  Estimate" (form pre-filled); full estimate ends on a "submitted" panel with a counting-up price and the
  owner's follow-up message.
- **Schedule availability (2026-12-15):** Today → "How busy are we?" (open / moderately booked / busy /
  fully booked + weeks + note); customers see "Estimated scheduling availability: approximately X–Y weeks"
  next to their estimate.
- **Smoother site (2026-12-15):** gentle page-to-page cross-fade, home sections fade up as you scroll; all
  motion switched off for people who prefer reduced motion.

## Not done yet
- Owner's 2026-12-14 list, priority 4: new logo direction, design polish, portfolio presentation. Then AI photo checks.
  and new requests; email customers on replies), customer reviews after a finished job, customers
  seeing their estimate requests before a job exists, performance dashboard.
- Swap the filler crew photos on the About page.
- Email to the owner on each new request; App Check.
- Placeholder photos, sample projects and reviews; schematic map; no HIC/lead-safe numbers yet.
- Online deposits deliberately left out.

## Next recommended action
Owner adds the two staff members (Leads → Staff access, role Crew or Estimator), adds the built-in
checklist templates (Checklists page), creates the first job and tries a checklist on a phone.

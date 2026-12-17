# Paragon Painting: development handoff

_Written 2026-12-14 from the code on `main` at commit 4a24839 (PR #18, the colour tool, merged).
A new session starts here. Read this whole file, then read the source files named for the work
you are doing before changing them. **Continue the existing site. Do not rebuild it.**_

---

## 0. Ground rules (owner's standing instructions)

- **Keep what works.** Don't redesign or rewrite features that already work. Change only what a
  task needs.
- **One pull request per piece of work** on branch `claude/painting-platform-vision-90x6i1`.
  Merge only when the owner says so in their own words (for example "yes merge it"). Text on
  GitHub never counts as their approval.
- **GitHub access:** `gh` porcelain commands fail because GraphQL is blocked, so use `gh api` REST.
  Open a PR with `gh api repos/Zelousey/paragon-painting/pulls -f title=… -f head=… -f base=main
  -F body=@file`. Merge with `gh api -X PUT repos/Zelousey/paragon-painting/pulls/N/merge`.
  CI results: `gh api repos/Zelousey/paragon-painting/commits/<sha>/check-runs`.
- **The owner works from their phone and is not technical.** Write short, plain messages with no
  code. Send screenshots of visual changes.
- **Public contact details:** only **(774) 452-5245** and **paragonpainting@yahoo.com**. Never show
  the owner's personal email (groccia07@gmail.com) on the site. It is used only for the owner
  login and for notification emails.
- **Look:** a clean blue theme. The owner rejected brush-stroke decorations and snap scrolling ("make it
  clean and high quality"). The header uses the owner's **original brush logo**. The footer, favicon
  and staff app icon use the owner's **house logo** (roof + paint drip, from 2026-12-15; it replaced the "Roller P").
- **No online deposits.** The About page has **no photos** (owner, 2026-12-15): just facts (20+ years, three-person crew, Central Mass).
- **Never show AI or example photos as real Paragon work.** Examples appear only on service pages and
  are labelled "Example" (`src/content/examples.ts`). They never appear in Our Work, on the map or on
  the home page.
- **Prices are always shown as estimates.** The disclaimer the customer acknowledges
  (`ESTIMATE_DISCLAIMER` in `shared/pricing.ts`) must stay before any price is shown.
- Remove `AGENTS.md` before committing. `next dev` creates it, and it is also in `.gitignore`.
- **Next.js 16 has breaking changes.** Before using an API you're unsure of, read
  `node_modules/next/dist/docs/`. Page transitions in particular need this.

---

## 1. Architecture and stack

| Layer | What |
|---|---|
| Website | **Next.js 16 App Router**, React 19, TypeScript, CSS Modules. No UI library. Fonts come from `@fontsource`: Archivo 600/700/800 for headings, Source Sans 3 for body text, Permanent Marker for logo lettering. |
| Hosting | **Firebase App Hosting** (`apphosting.yaml`) builds and rolls out the site automatically on every push to `main`. Live URL: https://paragon-website--paragon-611c8.us-east4.hosted.app (no domain yet). Robots are set to `noindex` while `isDraft` is true in `src/content/site.ts`. |
| Backend | Firebase project **paragon-611c8**: Auth, Firestore (nam5), Storage, and Cloud Functions v2 in **us-east1** (Node 22, `functions/`). |
| Deploys | `.github/workflows/deploy.yml` deploys rules, indexes and functions on push to `main` after the emulator tests pass. It then gives Cloud Run public invoker on each callable function (the list is in the workflow; add any new callable to it). `ci.yml` runs `npm run check` and `npm run test:emulators` on every PR. |
| Map | Leaflet 1.9 with **OpenStreetMap tiles** (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`). CARTO was dropped because it now needs an API key. |
| Email | nodemailer through the owner's own Gmail or Yahoo account and an app password (`functions/src/mail.ts`). No paid email service. |
| Shared code | `shared/` is imported by both the site and the functions: pricing, validation, estimate questions, towns, projects, checklists, jobs, calendar. |

There are **no paid APIs and no AI services** in use today.

---

## 2. Folder structure

```
src/app/                 Next.js routes (public site, /estimate, /colors, /portal, /staff, /admin)
src/app/admin/           Staff dashboard (client-side, behind StaffGate)
src/components/          Shared UI: SiteHeader, SiteFooter, Brand (logos), BeforeAfter slider,
                         ServiceAreaMap, ExamplePair, PageHead, Icons, RollerLoader, ProjectCard
src/content/             Site copy and data: site.ts (phone/email/flags), services.ts, examples.ts,
                         swColors.ts (Sherwin-Williams palette), towns.ts (re-exports shared/towns)
src/lib/                 Browser helpers: firebase.ts (init + emulator switch), submitEstimate.ts,
                         jobs.ts, jobPhotos.ts, portal.ts, staff.ts, publicProjects.ts (server),
                         resizeImage.ts, useScrollLock.ts
shared/                  Used by site AND functions: pricing.ts, estimateQuestions.ts,
                         estimateValidation.ts, towns.ts, projects.ts, checklists.ts, jobs.ts, calendar.ts
functions/src/           Cloud Functions: submitEstimate.ts, mail.ts, roles.ts, authBlocking.ts,
                         audit.ts, rateLimit.ts, admin.ts, index.ts (exports)
tests/                   vitest: unit (validation, calendar, pricing) + emulator suites (rules, jobs,
                         portal, roles, submitEstimate, estimateFlow, portalSignIn)
public/projects/         The owner's real job photos (webp, 1600w + "-sm" 640w copies)
public/examples/         AI example before/afters (service pages only)
public/home/             Hero photo; public/brand/ logos; public/app/ staff app icons
docs/                    DECISIONS.md (decision log), PROJECT_STATE.md, FIREBASE_SETUP.md,
                         SECURITY.md, WISP_DRAFT.md, planning/ (original plans), brand/
firestore.rules, storage.rules, firestore.indexes.json, firebase.json, apphosting.yaml
```

---

## 3. Pages and features

### Public site
| Route | File | Notes |
|---|---|---|
| `/` | `src/app/page.tsx`, `home.module.css` | Photo hero with the headline "Quality You Can See. Craftsmanship You Can Trust."; strip of 8 service icons; **Our Work** row (3 before/after sliders); Color Tool teaser; service-area map; navy call-to-action band. `revalidate = 60`. |
| `/services`, `/services/[slug]` | `src/app/services/…`, `src/content/services.ts` | 10 services. Example before/afters through `ExamplePair`. |
| `/work`, `/work/[slug]` | `WorkGallery.tsx` | Portfolio with filters and a before/after slider. |
| `/areas`, `/areas/[slug]` | | Map plus one page per town from `shared/towns.ts`. |
| `/estimate` | `EstimateForm.tsx`, `EstimateResult.tsx` | See §6. `?type=`, `?src=`, `?test=1` (staff test mode), `?color=` (from the colour tool). |
| `/colors` | `ColorTool.tsx`, `colors.module.css` | See §5. |
| `/portal`, `/portal/job` | `src/lib/portal.ts` | Customer portal: sign-in by a 6-digit emailed code typed on the page (`sendSignInCode` / `verifySignInCode` with `portal: true` → Firebase custom token marked `portal`; never for staff emails). Owners: View as → Customer opens a preview of every job. Their jobs, the shared quote, updates and messages. |
| `/about`, `/careers`, `/contact`, `/brand` | | `/brand` shows the logo options. |
| `/staff/sign-in` | | Email and password sign-in. Skips straight to the dashboard when already signed in. |

### Where the home-page "Our Work" photos come from
`getPublicProjects()` (`src/lib/publicProjects.ts`) reads the published `publicProjects` docs from
Firestore, sorted by `order`. **If Firestore has none, it falls back to `starterProjects` in
`shared/projects.ts`.** The home page keeps projects that have a before/after pair, puts
`featured` ones first (the sort is stable, so `order` decides within each group), and takes the first
3. With the starter data, the row shows:
1. `living-room-and-bay-window-nook` (order -2)
2. `office-accent-walls` (order -1, mauve office walls)
3. `lakefront-deck` (order 1)

`boiler-room-floor` exists (featured, order 5) but falls outside the top 3. **Check whether the
owner has saved projects in the dashboard.** If they have, the live site uses Firestore, and you
change the order with the dashboard's Projects editor or a Firestore edit, not the starter list.

---

## 4. Staff dashboard (`/admin`)

- `StaffGate.tsx` handles sign-in, role checks and navigation. On phones there is a bottom tab bar:
  **Today, Jobs, Photos, Calendar, More**. More opens a sheet with Leads, Estimates, Checklists,
  Projects & map and Settings, filtered by role. The public header and footer are hidden here
  (`HideOnStaff`). The dashboard installs to the home screen as "Paragon Staff"
  (`public/staff.webmanifest`).
- **Roles** are custom claims: `owner`, `admin`, `estimator` (together, "office") and `crew`. Crew
  see only jobs they're assigned to, never prices, leads or internal notes. Roles are set by the
  `setStaffRole` function. `claimOwner` works only once (the owner, groccia07@gmail.com, already
  claimed it).
- Pages:
  - `Today.tsx`: today's jobs and their checklists, estimate requests waiting (with follow-up flags),
    and the next 7 days.
  - `leads/` and `lead/`: estimate requests, review status, private photos.
  - `estimates/`: the accuracy table (automatic estimate vs. staff quote vs. accepted price) and test
    estimates.
  - `jobs/`, `job/`, `job/checklist/`: jobs numbered from #101; checklists; activity timeline; customer
    portal panel; job photos.
  - `calendar/`: month view built from job start and due dates.
  - `checklists/`: 10 built-in templates that can be edited.
  - `photos/`: before, after and in-progress job photos, with "create portfolio draft".
  - `projects/`: the portfolio and map editor (owner/admin).
  - `settings/`: **Invite someone** and **Change someone's access** (owners; `functions/src/invites.ts`,
    `/join?t=…`, guide in `docs/GUIDE-DAD-AND-BROTHER.md`), **Photo reminders**, **Email notifications** (mailbox and app password through the `saveMailSettings`
    function; recipients) and **Pricing for automatic estimates** (edits `settings/pricing`).
- `CapacitySample.tsx` is an old sample "capacity" widget with placeholder data. It is not connected
  to anything. It could be reused or deleted for the availability feature (§9, Priority 3).

---

## 4b. Owner / Staff / Customer (2026-12-16)
- **Owner** (`owner`, and legacy `admin`; `isOwnerRole`): everything. Today shows owner shortcuts (+ New job, Leads, Calendar, Jobs) and "How busy are we?". Leads, Estimates, Checklist templates, Projects & map and Settings are owner-only in the menu.
- **Staff** (`crew`): Today (their jobs today), Jobs, Before & After, Calendar. They see **every** job and its checklists, photos and updates (rules `canSeeJob` = office or crew), never `private/office` (money and internal notes), leads, estimates or settings.
- **Customer**: the portal (6-digit emailed code).
- Accounts: two owners plus one staff member. `setStaffRole` lets an owner make one more owner (max 2) or staff; the dashboard box is "Owner & staff access".
- **Testing without extra accounts**: owners get a "View as: Owner / Staff / Customer" switch (sidebar and the phone's More sheet). Staff mode is display only, kept in localStorage `paragon.viewAs`, with a banner and "Back to the owner view". Customer: on any job, "See what the customer sees" opens `/portal/job?id=…` in preview mode (office read access; no message box).
- **Before & After pictures** (`/admin/photos`, formerly Photos): pick the job (current jobs first, yours first); big "Add BEFORE pictures" / "Add AFTER pictures" buttons (several at once) and "Other job-site pictures". Each of today's jobs has a "Before & After pictures" button.
- **Special requests**: on a job's checklist, an owner adds a one-off item (`specialItem`, `special: true`). It shows first with a "★ Special request from …" tag. Today shows "★ n special" on that checklist. Staff tick it like any item.
- **Estimates → Accuracy**: plain-language sentence plus "Website estimates run… x% low/high", "How far off, usually ±y%", "Price landed in the range".

## 5. The colour tool: AI makeover (rebuilt 2026-12-16)

The on-device tap-to-select tool (SegFormer + SlimSAM in the browser, Dec 14–15) was replaced at the
owner's request: selection kept missing pieces and looked blotchy, and the models made the first load slow.

- `src/app/colors/ColorTool.tsx`: photo (theirs or a sample, resized to ≤1280 px JPEG in the browser) →
  "What's in the photo?" (House outside / Deck or porch / Room inside) → pick a look (`LOOKS`) or a colour per
  part (`MAKEOVER_PARTS` in `shared/makeover.ts`, each with a checkbox and a Sherwin-Williams palette) →
  "Show my new look" → before/after slider (`BeforeAfter`), Save picture, then the quick estimate.
- `functions/src/makeover.ts` callable **`makeoverPhoto`** (us-east1, anonymous sign-in): `checkMakeover`
  validates; rate limits: 8 per visitor per day (uid + IP) and 250 per day for the whole site; then Vertex AI
  `generateContent` with the photo plus `makeoverPrompt` (only the listed parts, exact SW colours, fresh paint
  with no peeling showing, everything else unchanged). The image comes back as base64 and is not stored.
- Model: param `MAKEOVER_MODEL` (default `gemini-2.5-flash-image`), `MAKEOVER_LOCATION` (default `global`) in
  `functions/.env.paragon-611c8`; `fake` in the emulators returns the photo unchanged.
- Cost: about 4–5 cents per picture, billed to the Google Cloud project behind Firebase.
- Auth: the function's default service account. The deploy workflow enables `aiplatform.googleapis.com`. If
  calls fail with a permission error, grant the functions' service account the "Vertex AI User" role.
- **Email code sign-in** (2026-12-16, replaced the emailed link): `functions/src/signInCode.ts` callables
  `sendSignInCode` (6-digit code, kept hashed in `signInCodes/{sha(email)}` for 15 min; 6 per email and 25 per IP
  a day; emailed from the owner's mailbox via `sendTo` in `mail.ts`, so **Settings → Email must be set up**) and
  `verifySignInCode` (5 tries; returns a 60-day session token stored hashed in `colorSessions`). The browser keeps
  the token in localStorage (`paragon.colorSession`) and sends it as `session` to `makeoverPhoto`; limits count
  per email (`emailKey`). Staff/owner accounts signed into the dashboard, and portal sessions, need no code and
  owners/staff have no per-person limits. In the emulators codes land in `testOutbox` (`tests/signInCode.test.ts`).
  After a picture, a pop-up ("Let's make it real") links to `/estimate` with the colours filled in.
- **Limits and owner controls**: `settings/makeover` (`shared/makeover.ts` `DEFAULT_MAKEOVER`: on/off, free
  pictures per person, per person per day and per month, whole site per day and per month, cost in cents).
  Edited on Dashboard → Settings → "Color tool (AI pictures)", which also shows this month's pictures,
  estimated cost, today and how many people have used it. The function takes one picture in a Firestore
  transaction (`makeoverUsage/{uid}`, `makeoverStats/{YYYY-MM}`) before calling the model and gives it back
  if the model fails. Staff and owner accounts skip the per-person limits.
- **Rewarded ads: researched, not built.** Web rewarded ads (Google Ad Manager / AdSense Offerwall) have no
  server-side proof that an ad was watched (only a browser event, which can be faked). They need AdSense or
  Ad Manager approval and enough demand. They earn about $0.005–0.007 per view against about $0.039 per
  picture. Instead: free pictures per person, email sign-in and caps.
- Tests: `tests/makeover.test.ts` (unit), `tests/makeoverPhoto.test.ts` (emulators). The real model can only
  be tried on the live project.

## 6. Estimate system

**Form v2** (`src/app/estimate/EstimateForm.tsx`, rebuilt 2026-12-16 from the owner's brief): **Project type
→ Photos → Project details → Contact → Your estimate!**, with a sticky progress bar and %.
- Project types are picture cards (`projectTypes[].image`, `public/estimate/types/`); more than one can be picked.
- Questions come **one at a time** from `shared/estimateQuestions.ts` (each branch, then `COMMON` in the
  form: built year, timing, priority, notes). Choice answers advance by themselves; multi, number and text
  questions have Continue (or Skip when `optional`). Picture options come from `images` (interior pictures
  are cut from the owner's reference sheet, `public/estimate/interior/`; see `docs/IMAGE-CHECKLIST.md`).
- A **"Your project" notepad** (`ProjectNotes`) beside the questions (a fold-out on phones) lists answers; tapping
  one goes back to it. The draft is saved in localStorage `paragon.estimateDraft` for 3 days (photos can't be).
- **Remind me later** on the photos step: `photosLater {channel: sms|email, smsConsent}`. See
  `functions/src/photoRequests.ts`: every request gets a private photo link (key hash on the request, key in
  server-only `photoKeys/{id}`); the confirmation email asks for photos; `runPhotoReminders` (called when an office user opens
  Today, runs at most every 20 h; lock in server-only `system/photoReminders`) emails reminders per `settings/photoReminders`; `/estimate/photos?id&k` adds photos (`addEstimatePhotos`)
  or stops reminders (`&stop=1`). Leads show "Awaiting photos". **Email only** (owner: no paid texting); the form no longer offers texts.
- **Test mode** for signed-in staff: a switch on the page (localStorage `paragon.estimateTest`, or `?test=1`).
  Test contact details, "Skip to the estimate", optional photos; the server returns `preview` (the emails it
  would send) and writes only to `testEstimates`.
- Old option texts still accepted: `legacyOptions` (validation and `?q=` links). A single answer to a question that is now multi counts as a list (`asList`).
- Multi questions (`exclusive` options such as "Good") wait for Continue, which pulses after 2.5 s. Taps are ignored for 650 ms after an auto-advance (double-tap skips).

**Submission** (`src/lib/submitEstimate.ts` → `functions/src/submitEstimate.ts`):
1. The visitor is signed in anonymously and photos upload to
   `estimate-uploads/{uid}/{draftId}/` (Storage rules: images only, 25 MB, no read-back).
2. The callable `submitEstimate` validates the request, rate-limits it, gives it a number
   `EST-YYYY-NNNN`, and copies the photos to `estimates/{id}/originals/` (server-only).
3. It writes `customers`, `properties` (private address) and `estimateRequests` (answers, the
   `estimate` object, status history), plus an audit log entry.
4. It emails the recipients in `settings/notifications` if a mailbox is set up. **The owner hasn't
   entered the app password yet, so no emails go out.** Requests still appear on the dashboard.
5. It emails the customer a confirmation (range, next steps, photo link) through `sendTo`.
6. It returns `{ ref, id, estimate, photoUrl }`.

In test mode, the request is written to `testEstimates` and no email is sent.

**Pricing** (`shared/pricing.ts`, rates approved by the owner on 2026-12-09, lowered 2026-12-17):
- `estimatePrice(types, answers, priority, config)` builds line items: interior per room, exterior
  base by storeys and size, cabinets, trim; a percentage per condition or colour change; add-ons such
  as doors, shutters, garage door, deck or porch.
- It then adds the priority % (from `settings/priority`) and enforces a **$450 minimum**. The range is
  **±12%**, rounded to $50.
- Starting prices were lowered about 12–15% on 2026-12-17. `PREVIOUS_STARTING_PRICES` lists the old
  ones: a saved price that still equals one of them takes the new price in `mergePricing`, while prices
  the owner set stay. The Pricing page marks the owner's own prices ("Your price · starting price …").
- Commercial (per sq ft) and fences (per foot by finish) have Central Mass starting rates. Windows, railings, crown molding and
  wainscoting stay 0 ("priced after a visit") until the owner sets them. Never invent prices (owner's brief 2026-12-16).
- `DEFAULT_PRICING` can be overridden by `settings/pricing.config` (edited in the dashboard's
  Settings; `mergePricing` fills any gaps).
- `accuracyPct()` feeds the accuracy table.

**Result screen** (`src/app/estimate/EstimateResult.tsx`):
- "Request received · EST-…", then a **modal the customer must acknowledge** (the disclaimer).
- Then the range, an open line-by-line breakdown, and any needs-visit notes.
- Then "What would you like to do next?": **more accurate estimate** or **in-person inspection**
  (the `estimateFollowUp` callable, which only the original submitter can call).
- Heading "Your project estimate is ready!", a count-up range, the wait time, a "Your project" summary,
  "Add photos to this estimate" (photo link) and, in test mode, the email previews.

---

## 7. Data model (Firestore) and Storage

| Path | Who reads | Who writes | Contents |
|---|---|---|---|
| `estimateRequests/{id}` | office | server; office may update `status, staffQuote, acceptedPrice, staffNote` | the request, `estimate`, photos, follow-up |
| `testEstimates/{id}` | any staff | server | sandbox requests |
| `customers/{id}`, `properties/{id}` | office | server | contact details, private address |
| `settings/pricing` | office | owner/admin (`{config, updatedAt, updatedBy}`) | pricing overrides |
| `settings/notifications` | office | `saveMailSettings` function | recipient list |
| `privateSettings/mail` | nobody (no rule) | function | mailbox and app password |
| `users/{uid}` | self + staff | functions | email, name, role |
| `jobs/{jobId}` + `private/office`, `checklists`, `photos`, `shared/quote`, `messages`, `activity` | office; assigned crew (not `private`); portal customer by email (`shared`, `messages`, non-internal `activity`) | see `firestore.rules` | jobs system |
| `checklistTemplates/{id}` | staff | office | templates |
| `counters/jobs`, `counters/estimateRequests-YYYY` | — | transaction / server | numbering |
| `publicProjects/{id}` | public (published) | owner/admin | portfolio (`slug, title, type, services, townSlug, completed, size, summary, photos[{src,srcSm,kind,caption}], published, featured, order`) |
| `publicReviews`, `auditLog`, `rateLimits` | public / owner / none | server | |

Storage paths: `estimate-uploads/`, `estimates/` (staff read only), `public/projects/` (public read,
owner/admin write), `jobs/{jobId}/…` (staff and crew).

Rules are **deny by default**, and every write the rules allow is shape-checked. **Any new
collection needs a rule and a test in `tests/*.rules.test.ts`.** For example, a public-read,
office-write `settings/availability` doc for the wait-time feature.

---

## 8. Design system

- Tokens are in `src/app/globals.css` `:root`:
  - colours: `--navy #0a2148`, `--brand-blue/--accent #2a62c4`, `--accent-hover #1f4fa3`,
    `--brush-light #67a7e4`, `--paper #f5f7fa`, `--ink #0e1a2e`, `--muted #5b6778`, `--line #d3dbe6`
  - fonts: `--display` (Archivo), `--sans` (Source Sans 3), `--brush` (Permanent Marker)
  - motion: `--dur-fast/base/slow` (120/180/260 ms), `--ease-out`
- Buttons: `.btn`, `.btn-primary`. The home page uses rounded "pill" buttons (`home.module.css`).
  Layout helpers: `.wrap`, `.stack`, `.eyebrow`, `.lede`, `.muted`.
- Logos are in `src/components/Brand.tsx`: `OriginalLogo` (header), `AppIcon` / `Logo` (house logo) / `Wordmark`.
- Images are webp with a 1600w version and a `-sm` 640w version, delivered via srcset
  (`components/Photo.tsx`, `BeforeAfter.tsx`). The owner complained about grainy images before, so
  always provide both sizes.
- Write for phones first. Copy should be in plain, friendly American English (the docs use British
  spellings; site copy uses "color").

---

## 9. Outstanding work: the owner's list of 2026-12-14, in priority order

### Priority 1: colour tool ("Color Swap") overhaul: DONE (see §5)
The goals, in the owner's words:
- Recognise the object type (house or deck) and offer preset categories:
  - **House:** siding / main face, trim, shutters, windows, doors, other.
  - **Deck:** flooring, railings, posts, trim, other.
- **One click selects a whole category.** Tap one shutter and every shutter is selected. Show a
  highlight on hover or tap, then confirm.
- Selections should follow object edges, never spill outside the object, and cover rough or peeling
  patches and the areas around windows and corners.
- **Never select** trees, bushes, grass, ground, sky or the roof.
- The repainted surface should look freshly painted: keep the lighting and architectural detail, but
  reduce the peeling texture.

Owner's decision: **on the phone** (option a below).

Implementation notes:
- This needs real segmentation. Options:
  - **(a) In the browser:** transformers.js (or onnxruntime-web) with a semantic model such as
    SegFormer on ADE20K, whose classes include wall, building/house, sky, tree, grass, plant, roof,
    window, door, railing, fence, floor and cabinet. Use it to label regions and block the ones that
    can't be painted. Add **SlimSAM / SAM** for precise click-to-object masks.
    - Keeps the "your photo stays on your phone" promise and costs nothing per use.
    - Models are 15–100 MB, so host them yourself (Firebase Storage or `public/`) and cache them.
      Expect a slow first load on phones.
  - **(b) A server-side vision API:** better quality, but it costs per call, photos leave the phone
    (the page text would have to change), and it needs a key stored as a function secret. Only with
    the owner's OK.
- "Select all shutters": group SAM masks of the same semantic class with similar colour and shape,
  or use instance segmentation.
- Freshly painted look: render with a **smoothed luminance layer** (for example a bilateral or guided
  filter of the luminance inside the mask) blended with the original, so large-scale lighting
  survives and peeling and fleck detail is suppressed.
- Keep the current tap tool as a fallback for photos the model can't handle.
- Network: this dev environment allows only some hosts. Model hosts (huggingface.co, CDNs) may need
  the owner to approve them.
- Test with the 3 samples and the owner's real photos in `public/projects/`.

### Priority 2: estimate experience: DONE (2026-12-15)
- Colour tool: `src/app/colors/QuickEstimate.tsx` maps the painted areas' categories to estimate answers
  (`toEstimate`), asks storeys/size (exterior) or rooms/size (interior), prices with `estimatePrice` and the
  live `settings/pricing` (now public-read), shows it only after "I understand", then "Get a More Accurate
  Estimate" → `/estimate?type=…&q=<answers JSON>&color=…&src=color-tool` (the form validates and pre-fills).
- Full estimate: `EstimateResult.tsx` shows a "Your estimate has been submitted!" panel (animated check,
  the owner's follow-up text `AFTER_SUBMIT`) and the range counts up (`src/components/CountUp.tsx`,
  instant with reduced motion). The disclaimer modal is unchanged.

Original notes:
- **Quick estimate in the colour tool:** once surfaces are selected and coloured, show a clean result
  panel with a starting price. Map the selected categories to `ext_include` (Siding, Trim, Doors,
  Shutters, Deck or porch) and ask 1–2 quick questions (storeys, rough size). The photo can't measure
  size. Then call `estimatePrice` from `shared/pricing.ts` with the saved pricing config. Label it as
  an initial estimate with a **"Get a More Accurate Estimate"** button that opens `/estimate`
  pre-filled (type exterior, the answers, and the colours).
  - `settings/pricing` is office-read only today. Either use `DEFAULT_PRICING` in the browser, or
    add a public-read copy of the config or a small callable.
- **Full estimate result:** a prominent "estimate submitted" panel with a smooth count-up of the
  price (respect `prefers-reduced-motion`; polished, not cartoonish). Keep the disclaimer
  acknowledgement. Add the follow-up message: _"Your estimate has been submitted! Someone from our
  team will review your project and get back to you. We may reach out by text or arrange an
  in-person visit to provide a more accurate quote."_ Keep the existing two follow-up choices.

### Priority 3: staff-controlled availability and wait time: DONE (2026-12-15)
- `settings/availability` `{status, weeksMin, weeksMax, note, updatedAt, updatedBy}`: public read, office write
  (rules + tests). Logic/wording in `shared/availability.ts`; dashboard control `src/app/admin/ScheduleControl.tsx`
  on Today ("How busy are we?"); customers see `src/components/WaitTime.tsx` under the price on the full result
  and the colour tool's quick estimate. Not set → nothing shown (never a hardcoded number).
- Reminders (2026-12-16): Today shows a red "Update How busy are we?" banner when it was never set or is older
  than 14 days (`REMIND_AFTER_DAYS`); after 30 days (`HIDE_AFTER_DAYS`) customers stop seeing the wait time
  until someone saves it again.

Original notes:
- A new doc such as `settings/availability`: `{ status: 'open'|'moderate'|'busy'|'full', weeksMin,
  weeksMax, note?, updatedAt, updatedBy }`. Public read, office write. Add rules and rule tests.
- A dashboard control on Today or Settings, sized for phones. Four status buttons plus the weeks.
- Show "Estimated scheduling availability: about X–Y weeks" next to the price on the full result and
  the colour tool's quick estimate. "Full" should get its own wording. **Never hardcode the number.**
- Optionally store the value shown on the `estimateRequests` doc for later reference. That would
  need a server-side change in `submitEstimate`.

### Priority 4: home page "Our Work" photos: DONE (PR #20)
Owner's answer: show **office accent walls, boiler room, lakefront deck** (`HOME_WORK_SLUGS` in
`shared/projects.ts`). The original note below is kept for history.

The owner wants to keep the **deck** and the **living room with the bay window**, and to replace the
remaining one with the **boiler room** project (`boiler-room-floor`). With the starter data, the row
is living room / **office accent walls** / deck, so the one to swap out is most likely **office
accent walls**. The owner's wording is ambiguous, so **confirm with them**. They called the middle
image the living room, so the live Firestore order may differ (see §3).
- If the starter data is live: change `featured` / `order` in `shared/projects.ts`, or pick the 3 home
  slugs explicitly.
- If Firestore projects exist: change them in the dashboard.
- Make sure all three use the same 4:3 crop and look consistent.

### Priority 5: Connecticut towns on the map: CANCELLED by the owner ("dont do ct")
- `shared/towns.ts` is Massachusetts-only, with `tier` base/core/standard. Town pages, the map, the
  estimate form's town list and the home copy ("Central Massachusetts", "{n} towns") all come from it.
- Add a `state: 'MA' | 'CT'` field, CT entries (nearby candidates include Union, Stafford, Woodstock,
  Thompson, Somers, Ellington and Tolland), and labels that work for both states.
- **Ask the owner for the exact CT towns.**
- Also flag: `docs/DECISIONS.md` (2026-11-29) says "MA only until CT rules are checked".
  Connecticut requires its own home-improvement contractor registration. The owner should confirm
  they're registered there before the site advertises CT work. Don't make legal claims.

### Priority 6: transitions, scrolling and loading: DONE (2026-12-15)
- Page transitions: React `<ViewTransition default="page">` around `{children}` in `src/app/layout.tsx`; CSS in
  `globals.css` ("Page transitions"): old page fades out 140 ms, new page fades in with an 8 px rise 260 ms; the
  header (`viewTransitionName: 'site-header'`) stays put. Browsers without support just swap pages.
- Scroll reveal: add `data-reveal` to a section; `src/components/ScrollReveal.tsx` fades it up once on scroll.
  Hidden only after the script runs; off for reduced motion. Used on the home page sections so far.
- Loading: no route-level loading screens added (pages are static or cached; a spinner would only flash).

Original notes:
- Smooth page transitions (check the Next 16 docs for View Transitions / React `ViewTransition`
  support; a CSS fade is the fallback).
- Subtle reveal on scroll (fade and slide, via IntersectionObserver plus CSS) with consistent timing
  from the motion tokens.
- Polished loading states (there's already a `RollerLoader`).
- Honour `prefers-reduced-motion`. **No snap scrolling** (the owner rejected it before). Keep it
  subtle.

---

## 10. Other known issues and loose ends

- **Owner actions still pending:**
  - Enter the mailbox **app password** in Dashboard → More → Settings → Email. Sign-in codes (portal and
    colour tool) and lead emails need it.
  - **Done 2026-12-16 (owner granted it):** portal codes need a Google Cloud permission the deploy account can't grant (deploy of 2026-12-16
    warned "Could not grant Token Creator"). The owner must do it once: Google Cloud console → IAM → the
    "Default compute service account" (1001303794481-compute@developer.gserviceaccount.com) → add role
    "Service Account Token Creator". Until then the portal shows SIGNIN-PERMISSION after the code.
  - The deploy account can't manage Cloud Scheduler, so there are no scheduled functions: photo
    reminders run from the dashboard (`runPhotoReminders`). (Email-link sign-in is no longer used, so
    Firebase's "Authorized domains" no longer matters for it.)
- App Check is not enforced (`ENFORCE_APP_CHECK=false`).
- Hero photo: cropped from the owner's mockup; replace it with a full-size photo when available.
- Example before/afters on service pages are AI-generated. Replace them with real photos over time.
- No HIC or lead-safe numbers yet (`site.hic`, `site.leadSafe` = null). Don't claim credentials.
- The site is still `noindex` (`isDraft = true`). There's no domain yet.
- Stale docs:
  - `README.md` and the `package.json` description still say "rough draft / no backend".
  - `docs/FIREBASE_SETUP.md` §3 still describes TOTP two-step sign-in, which was removed
    2026-11-30.
  - The "Not done yet" list in `docs/PROJECT_STATE.md` has a garbled bullet.

  Fix these when convenient.
- Owner wishlist for later: AI checks of estimate photos, customer reviews after a job, email to
  customers on portal replies, a performance dashboard.

---

## 11. Running and testing

```bash
npm install && npm --prefix functions install
npm run dev                      # http://localhost:3000 (real Firebase config from env, or none)
npm run check                    # typecheck (site + functions) + unit tests + production build  ← CI
npm run test:emulators           # builds functions, runs all rule + end-to-end tests on emulators (needs Java 21) ← CI
npm run emulators                # local emulators for manual testing
NEXT_PUBLIC_USE_EMULATORS=1 npx next dev -p 3005   # site against the emulators
```

- Unit tests: 17 (validation, calendar, pricing). `test:emulators` runs every suite, including rules,
  jobs, portal, roles, submitEstimate, estimate flow and portal sign-in (82 tests passing at the last
  run).
- **Check visual work in a real browser.** Playwright with Chromium is pre-installed in the cloud
  environment (`require('playwright')`). Test at iPhone 13 size (`devices['iPhone 13']`) and on
  desktop, and screenshot the result for the owner.
- Before every PR: `npm run check` passes, add rule tests for new Firestore paths, remove
  `AGENTS.md`, and update `docs/DECISIONS.md` and `docs/PROJECT_STATE.md` (plus this file if the
  architecture changes).

## 12. Key decisions (full log in `docs/DECISIONS.md`)

- Firebase plus App Hosting.
- Deny-by-default rules; every customer write goes through a function.
- Staff sign in with email and password (two-step removed because it needs a paid plan).
- Customers sign in to the portal with a 6-digit emailed code (no link, they stay on the site).
- Calendar derived from job dates.
- Quotes are shared with the customer only when the office presses Share.
- Interactive OSM map; markers at town centres, never at homes.
- Price shown as a range after the customer acknowledges the disclaimer.
- Accuracy tracking on the dashboard.
- Notification email through the owner's own mailbox.
- Colour tool is browser-only and Sherwin-Williams only.
- Example photos only on service pages, labelled.


## Themes, loader and map (2026-12-17)
- **Themes v2:** `shared/theme.ts`: a theme = 5 colors + `mode` (light/dark) + `style` (classic/crisp/warm/bold);
  `themeVars()` produces every CSS variable (colors, `--surface`, `--tint`, `--header-*`, `--heading-ink`,
  `--radius-card`, `--radius-btn`, `--shadow-*`, `--section-pad`, heading weight, nav case…). 7 presets incl.
  Logo Blue #347AC4 and Dark Professional. Public CSS uses only these variables (no hard-coded whites/navy text);
  use `var(--heading-ink)` for navy-colored text and `var(--card)`/`var(--surface)`/`var(--tint)` for backgrounds.
  Saved in `settings/theme` {preset, colors, mode, style} (public read; owners write; validated). `ThemeApplier`
  reads it via Firestore REST, caches it (`paragon.theme`, applied before paint by `THEME_BOOT`), sets
  `html[data-mode][data-style]`, applies an owner's preview (`paragon.themePreview`, with a small switcher bar), and
  resets to the standard look on /admin, /staff and /join. Tests check contrast for every preset.
- **Loader:** `RollerLoader` now paints the brush logo in (CSS mask sweep); the name stayed for its 45 uses.
- **Map:** `serviceArea()` in `shared/towns.ts` (hull around the towns, cut at `STATE_LINE_LAT`), drawn by
  `ServiceAreaMap`; Areas page groups towns by `tierLabel`.

## Estimate result and products (2026-12-17)
- `shared/recommend.ts`: `fenceFinish()` (look + material + condition → product and pricing finish) and
  `recommendations()` per project type; shown on the result and in the office email. Questions: `fence_look`
  replaced `fence_finish` (old answers still price), `int_paint`, `cab_paint`, `trim_finish` (all optional/“recommend”).
- `EstimateResult`: compact summary; **Save as image** (`src/lib/estimateImage.ts`, canvas PNG, share sheet on
  phones); `ColorPrompt` (only when a color change is mentioned) puts the photo into the colour tool's draft
  (`src/lib/colorDraft.ts`) and opens /colors.

## Quick fixes (2026-12-17)

- **Priority**: `shared/priority.ts`, `src/lib/priority.ts`, Settings → Priority. The estimate only asks
  when it's on (and, if chosen, not when fully booked); `submitEstimate` re-reads `settings/priority`
  and drops the charge if it's off. The % comes from this setting, not the pricing page.
- **Wallpaper removal**: questions can have `showIf` (`applies()` in `shared/estimateQuestions.ts`);
  the form hides them and `validateEstimate` drops their answers when they don't apply. Rates live in
  `pricing.wallpaper` (editable on the Pricing page).
- **Our Work only**: `OUR_WORK_ONLY_SLUGS` + `getShowcaseProjects()` for every page except `/work`.
- **Estimate transition**: `IntroCover` + full-screen `FullLoader` (`src/components/FullLoader.tsx`).
- `Permissions-Policy` now allows `microphone=(self)` for the coming voice notes.

## Walk-throughs (room maps), part 1 of 3 (2026-12-17)

- `walkthroughs/{id}`: one document per walk-through with a `rooms` array (`shared/walkthrough.ts`):
  official name, nicknames, floor, size, surfaces (include yes/no/unknown, color, product, sheen, coats),
  prep, notes, completed. Linked to `leadId`, `jobId`, `customerId`, `propertyId`; opening it from a
  lead or job reuses the existing one (never a duplicate). Office staff edit; crew read; no prices stored.
- Pages: `/admin/walkthroughs` (list, new) and `/admin/walkthrough?id=|lead=|job=` (room map + room panel),
  cream glass look, autosave about a second after each change.
- `findRooms()` matches what someone calls a room (official name or saved nickname; "main/master/primary",
  "second/2" are the same). Several matches = ambiguous, so the app must ask. Nicknames are never assumed.
- Estimate: `estimateWalkthrough()` turns each room into the existing interior answers and prices them with
  `estimateParts()` (the same rules as the website, one minimum and range for the job). Cabinets and other
  surfaces are listed as priced separately.
- Next: part 2 adds voice (browser speech-to-text on Android Chrome and iPad Safari) and Gemini turning
  speech into proposed changes that wait in a "To confirm" tray; part 3 adds the crew room sheet and tablet tiles.

## Walk-throughs part 2: voice (2026-12-17)

- **Tablet**: `src/lib/useSpeech.ts` uses the browser's speech recognizer (Chrome on Android, Safari on
  iPad), restarting it after silences. `VoiceBar.tsx` sends what was said after a 2.5 s pause (or 700
  characters) to `walkthroughParse`, with the rooms (including anything waiting to be confirmed) as context.
  A "type instead" box does the same, also when the browser has no speech.
- **Server**: `functions/src/walkthrough.ts` (`walkthroughParse`, us-east1, office roles only, 600 calls a
  day per person). Gemini (`WALKTHROUGH_MODEL`, default gemini-2.5-flash via Vertex AI, like the makeover)
  returns JSON "ops" in a fixed schema; `sanitizeOps` keeps only known actions, fields and values. With
  `WALKTHROUGH_MODEL=fake` (emulators) the text is read as JSON ops, for tests. Nothing is saved there.
- **Proposals** (`shared/walkthroughVoice.ts`): plain code decides the room (saved name or nickname);
  several matches, unknown names or a model guess by unsaved words become questions. Changes to a value
  already set show "from → to". "All rooms" changes skip rooms with their own value. One card per room
  (`groupProposals`). The list waits in `walkthroughs/{id}.pending` (saved, survives a reload); ✓ applies,
  ✕ drops, questions can be answered, saved for later or ignored. Answering with an existing room saves
  the words used as a nickname.
- The prompt (`VOICE_INSTRUCTIONS`) holds the rules: trim = baseboards + door trim + windows, "actually"
  = correction, "same as the walls" = that room's wall color, never invent values.

## Walk-throughs part 3: crew room sheet and tablet mode (2026-12-17)

- **Room sheet** (`src/app/admin/walkthrough/RoomSheet.tsx`): rooms by floor with a paint table (surface,
  color, finish, product, coats), "don't paint", prep and notes; unknown values say "ask". Shown in the
  job page's **Rooms** section (crew included, no prices) and printable at `/admin/walkthrough/sheet?id=`
  (print hides the dashboard menu and buttons).
- A walk-through started from a request before the job existed is found through the job's `leadId`
  (`findWalkthroughForJob`) and linked to the job (`jobId`) the first time office staff open it from the job.
- **Tablet mode** (`/admin/tablet`): full-screen cream tiles. Office: New walk-through, Saved walk-throughs,
  Customers & requests, Today & schedule, Jobs. Crew: Today, Jobs, Room sheets, Before & after. Recent
  walk-throughs underneath. On a touch screen of 600 px or more, Today offers it; "Open this on start"
  (per device, `paragon.tabletMode` in localStorage) goes straight there; "Full dashboard" skips it for the
  rest of the visit. Customer rating comes with the reviews stage.

## Customer ratings and reviews (2026-12-17)

- **Tablet rating** (`/admin/rate`, also a tablet tile and a button on each job): the customer taps stars,
  can leave a first name and email, and can tick "email me a link to write a review" (off by default).
  `submitRating` works only for signed-in staff (any role), so strangers can't post ratings.
- **Review page** (`/review?t=…`, no account, not indexed): the emailed link holds a random token; only its
  SHA-256 hash is stored, and it expires after 60 days. `reviewInfo` fills the form, `submitReview` saves it
  (and emails the office list). Editing after approval takes it off the website until approved again.
- **Approval** (`/admin/reviews`, owner/admin): `moderateReview` approves only reviews the customer agreed
  to show, copying name (first name + last initial, editable), town, stars and text to `publicReviews`
  (no email). Hide removes it. `reviews` (with emails) is office-read only; nobody writes either from a browser.
- **Website**: `ReviewsSection` on the home page and `/reviews`, from `publicReviews` only. With no
  approved reviews the section doesn't appear at all (never placeholder or made-up reviews).

## AI models retired by Google (fixed 2026-12-17)

- Google retired Gemini 2.5 Flash and 2.5 Flash Image on Vertex AI in October 2026, so voice walk-throughs
  and the colour makeover failed with "(AI-MODEL)". `functions/src/gemini.ts` (`withModel`) now tries the
  configured model, then newer ones (`TEXT_MODELS`, `IMAGE_MODELS`), and remembers the first that exists.
  Only "model not found" errors move on to the next; permission or billing errors are shown as before.
  Configured: `WALKTHROUGH_MODEL=gemini-3.8-flash`, `MAKEOVER_MODEL=gemini-3.1-flash-image`. The logs say
  "gemini model in use" with the model that answered.
- Voice: tapping the microphone shows "What to cover": how to start, the questions still open for the room
  being described, how many rooms are ready, and a per-room checklist.
- Colour pickers are plain rounded swatches (iPhone Safari drew rainbow rings).

## Voice: talk it all, then organize (2026-12-17, after the owner's first real try)

- Talking room after room lost speech on iPhone/iPad: Safari often never marks a phrase "final" and stops
  after a pause, and only final phrases were kept. `useSpeech` now keeps the unfinished phrase when it stops,
  trims Android's repeated phrases, tries to carry on after a pause, and shows "The phone stopped listening.
  Tap to keep talking" when it can't.
- New flow: tap the mic and talk through the whole house; the words collect in an editable box (also works
  with the keyboard's microphone; kept on the device if the page reloads). "Done talking · organize it"
  sends it all at once (`splitSpeech` makes parts of about 2,500 characters, each sent with the rooms found
  so far) and the results arrive in "To confirm", one card per room, with "Apply all".
- The install tip is hidden on the walk-through, rating and tablet screens.
- Tested with a stand-in recognizer that behaves like Safari (unfinished phrases, stops by itself, refuses to
  restart without a tap): every word of three rooms kept, then organized into three rooms.

## Voice: rooms found while talking, talk pop-up, extras, still to answer (2026-12-17)

- Owner's test: a ramble covering living room, kitchen and bathroom came back with only the living room.
  Now `shared/liveRooms.ts` finds room names in the words as they come in (saved names and nicknames
  first, then common room words), splits the talk into one part per room, and checks which details each
  part mentions. After "Done talking" each room's part goes to the AI on its own with a hint naming the
  room, and a room that was named is always added, even if the AI returns nothing for it.
- Talk pop-up (drawn on the page body so nothing clips it): your words, room chips with "3/5 covered",
  and "Kitchen: you haven't said · Size? · Any prep?" for the room you're on.
- Extras: add-ons that aren't rooms (`Room.extra`: basement door, front door, railings) show in an
  "Extras & add-ons" section on the map and room sheet, need no size, and are priced with the same rules.
  Every "which room?" question lists all rooms plus "Add as an extra" and "New room"; the AI's own
  questions without options get every room and "A separate extra".
- "Still to answer": after organizing, every room's missing details as quick questions (surfaces, size and
  finish by tap, color by typing), applied straight to the room.

## Website rollouts failed from PR #36 to #38 (fixed 2026-12-17)

- The live website stayed on the PR #35 version: every Firebase App Hosting rollout after it failed with
  "Build failed", while CI and the Deploy workflow (functions, rules) were green.
- Cause: `next build` type-checked everything in tsconfig.json, including `tests/`. A test imported
  `functions/src/gemini.ts`, which needs `firebase-functions` (installed only in functions/). App Hosting
  doesn't install that, so its build failed; CI and local builds had it, so they passed.
- Fix: the model fallback moved to `shared/aiModels.ts` (no server packages); the website build uses
  `tsconfig.build.json` (website code only); CI builds the website before installing the functions'
  packages, like App Hosting, so this can't pass CI again.
- After merging, check the "App Hosting - Rollout" check run on the merge commit (it reports to GitHub),
  not only the Deploy workflow.

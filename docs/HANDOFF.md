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
| `/portal`, `/portal/job` | `src/lib/portal.ts` | Customer portal: sign-in by emailed link, their jobs, the shared quote, updates and messages. **The owner has not yet enabled "Email link (passwordless sign-in)" in Firebase Auth, so customer sign-in shows an error until they do.** |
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
  - `settings/`: **Email notifications** (mailbox and app password through the `saveMailSettings`
    function; recipients) and **Pricing for automatic estimates** (edits `settings/pricing`).
- `CapacitySample.tsx` is an old sample "capacity" widget with placeholder data. It is not connected
  to anything. It could be reused or deleted for the availability feature (§9, Priority 3).

---

## 5. The colour tool (rebuilt 2026-12-15, Priority 1)

Files: `src/app/colors/ColorTool.tsx` (screen), `paint.ts` (image maths, unit-tested in
`tests/paint.test.ts`), `scene.ts` (labels → blocked/kinds/scene/category names),
`segment.worker.ts` (recognition in a Web Worker). **Everything runs in the visitor's browser;
photos are never uploaded.**

1. **Load**: upload or sample (House, Deck, Living room) → canvas, max 1400 px; `softCopy` (5×5 blur)
   for picking; a quarter-size copy for the hover preview.
2. **Recognition** (`segment.worker.ts`): transformers.js `@huggingface/transformers` 4.3.2,
   model **`Xenova/segformer-b0-finetuned-ade-512-512`** (q8, 4.4 MB, ADE20K 150 classes) on a ≤512 px
   copy, about 5 s on a laptop, longer on phones. Model files come from huggingface.co and the ONNX
   runtime `.wasm` from cdn.jsdelivr.net (both cached by the browser). The tool works while it runs,
   and falls back to "connected piece only" taps if it fails.
   - **Blocked** (refused with a friendly message): sky, trees, plants, grass, ground/paths/roads, rocks,
     people, vehicles, furniture…, plus water labels **only where the pixel is blue** (this model calls
     some deck boards "sea"). **Roofs**: the model has no roof class, so `looksLikeRoof()` refuses a
     grey/brown piece with sky or trees right above most of its top edge.
   - **Kinds** (`kindOf`): a tap only spreads within its kind. Outdoors: building (house, wall, door,
     window…) vs. deck+railings. Indoors: walls, ceiling, floor, cabinets, doors/windows, railings.
   - **Scene** (`detectScene`): house / deck / room / unknown → the hint text and the category chips
     (House: Siding, Trim, Shutters, Windows, Doors, Other; Deck: Deck floor, Railings, Posts, Trim,
     Other; Room: Walls, Ceiling, Trim, Doors, Cabinets, Other). Each area gets a guessed category
     (`guessCategory`) the visitor can change; the quick estimate (Priority 2) will use these.
3. **Tap** (`seedAt` → `matchAll` or `matchConnected` → `cleanSelection`): "Every matching part" (default)
   or "Only the piece I tap". `cleanSelection` decides which matching pieces join by the tapped piece's
   type: a big surface keeps other big pieces (not small look-alikes like glass); a solid object
   (shutter, door, post) keeps pieces of similar size and shape (one shutter → all shutters, not the
   door or dark glass); thin networks (trim) keep everything but specks. Small holes relative to the
   surrounding piece are filled (peeling patches), big ones (windows) are not. Desktop hover shows a
   preview. Undo (15 steps), clear, slider for tolerance (6–45, default 18).
4. **Render** (`render`): new colour × broad light (a blur of brightness that ignores outliers such as
   peeling patches, `shadingFor`) × a little clamped fine detail, so it reads as fresh paint.
5. Known limits: strong sun vs. shade on the same surface needs a second tap; the b0 model is coarse on
   decks; colours are approximate (fine print says so).
6. "Use this color in my estimate" → `/estimate?color=…` (validated in `EstimateForm.tsx`).

### Update 2026-12-15 (owner: "click what you want to change, it highlights it, choose a color, super simple")
- A second model, **SlimSAM** (`Xenova/slimsam-77-uniform`, q8, ~14 MB), runs in the same worker after
  SegFormer: it encodes the photo once (≤1024 px), then each tap returns three exact outlines (`outlinesAt`).
- Tap logic (`ColorTool.tsx` `tap`): colour matching first; if the tapped piece is a big surface (≥3% of the
  photo: siding, wall, deck floor) use the colour selection plus the largest model outline that is mostly
  that surface (`surfaceOutline`, fills sun/shade patches). Otherwise use the exact outline
  (`chooseOutline`) and, in "every matching part", trace each matching piece with the model too (all
  shutters exactly, not the door). Taps wait until both models are ready.
- UI: no more "areas"/"add area". Each tap makes a new part (or replaces a part that has no colour yet);
  tapping a painted part selects it to recolour. Steps 1-2-3 (tap, pick a color, see your price), Popular
  colours first, "Your colors" list, Undo / Start over / Hold to compare; tolerance and "only the piece I
  tap" are tucked under "Picked too much or too little?". Selection shows as a light wash with an outline.
- First load downloads ~19 MB of models + the ONNX runtime (cached afterwards); ready in ~15 s on a laptop.

### Update 2026-12-15 (2): automatic parts + one-tap looks (owner: "a full transformation")
- After both models are ready, `findParts` (paint.ts) finds seed points automatically. House: siding (the
  building's most common colour), trim (largest light piece), door (tall piece at the bottom middle) and
  shutters (2+ similar tall dark pieces). Room: walls, ceiling. Decks: none (sun/shade and railings in
  front of the camera made it unreliable), so the customer taps the boards and railings.
- Each seed runs the same `selectAt` as a tap. Trim is traced board by board with SlimSAM, so worn and
  scraped wood is covered.
- Panel: "Pick a look" (`LOOKS` in ColorTool.tsx, e.g. Navy colonial, Classic white, Modern gray, Coastal blue,
  Bold charcoal) colours every part at once. "What gets painted" lists the parts with a checkbox and a
  colour button each. Tapping the photo still adds a missed part.
- Fresh-paint render: detail clamped to 0.88–1.08 with exponent 0.22, so peeling and scraping don't show
  through.

## 6. Estimate system

**Form** (`src/app/estimate/EstimateForm.tsx`): 5 steps, **Project → Photos → Details → Contact →
Review**.
- Project types: interior, exterior, cabinets, trim, commercial, other. The questions for each type
  are in `shared/estimateQuestions.ts`, with answers stored by id (`int_rooms`, `ext_stories`,
  `ext_include`, …).
- The customer can tick priority scheduling. `?test=1` puts staff in test mode.
- Validation lives in `shared/estimateValidation.ts`, shared with the server.

**Submission** (`src/lib/submitEstimate.ts` → `functions/src/submitEstimate.ts`):
1. The visitor is signed in anonymously and photos upload to
   `estimate-uploads/{uid}/{draftId}/` (Storage rules: images only, 25 MB, no read-back).
2. The callable `submitEstimate` validates the request, rate-limits it, gives it a number
   `EST-YYYY-NNNN`, and copies the photos to `estimates/{id}/originals/` (server-only).
3. It writes `customers`, `properties` (private address) and `estimateRequests` (answers, the
   `estimate` object, status history), plus an audit log entry.
4. It emails the recipients in `settings/notifications` if a mailbox is set up. **The owner hasn't
   entered the app password yet, so no emails go out.** Requests still appear on the dashboard.
5. It returns `{ ref, id, estimate }`.

In test mode, the request is written to `testEstimates` and no email is sent.

**Pricing** (`shared/pricing.ts`, rates approved by the owner on 2026-12-09):
- `estimatePrice(types, answers, priority, config)` builds line items: interior per room, exterior
  base by storeys and size, cabinets, trim; a percentage per condition or colour change; add-ons such
  as doors, shutters, garage door, deck or porch.
- It then adds +10% for priority and enforces a **$500 minimum**. The range is **±15%**, rounded to
  $50.
- Commercial and "other" return `needsVisit` (priced after a visit).
- `DEFAULT_PRICING` can be overridden by `settings/pricing.config` (edited in the dashboard's
  Settings; `mergePricing` fills any gaps).
- `accuracyPct()` feeds the accuracy table.

**Result screen** (`src/app/estimate/EstimateResult.tsx`):
- "Request received · EST-…", then a **modal the customer must acknowledge** (the disclaimer).
- Then the range, an open line-by-line breakdown, and any needs-visit notes.
- Then "What would you like to do next?": **more accurate estimate** or **in-person inspection**
  (the `estimateFollowUp` callable, which only the original submitter can call).
- **There is no animation and no wait time yet.**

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
  - In the Firebase console, enable **Authentication → Email link (passwordless sign-in)**. The
    customer portal fails until this is on.
  - Enter the Gmail **app password** in Dashboard → More → Settings → Email.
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
- Customers sign in to the portal by emailed link.
- Calendar derived from job dates.
- Quotes are shared with the customer only when the office presses Share.
- Interactive OSM map; markers at town centres, never at homes.
- Price shown as a range after the customer acknowledges the disclaimer.
- Accuracy tracking on the dashboard.
- Notification email through the owner's own mailbox.
- Colour tool is browser-only and Sherwin-Williams only.
- Example photos only on service pages, labelled.

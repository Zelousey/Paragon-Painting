# Decisions log

| Date | Decision | Notes |
|---|---|---|
| 2026-11-29 | Platform gets its **own GitHub repository** | Zelousey/paragon-painting; planning docs moved to `docs/planning/` |
| 2026-11-29 | Stack: **Firebase** (separate project from Zelos) + Next.js on App Hosting | Plan §8.1 updated |
| 2026-11-29 | Brand: **Paragon Painting** | Logo image to come; domain not chosen yet (something like "Paragon Painting network") |
| 2026-11-29 | Based in **Holland, MA**; serve about 30–40 min' drive (Central Mass first) | `05_SERVICE_AREA.md`; MA only until CT rules are checked |
| 2026-11-29 | **Online deposits deferred** | Phase 1 quotes accepted by click + typed name; deposits handled offline |
| 2026-11-29 | No HIC number or lead-safe firm licence yet | The site shows no credentials and makes no lead-safe claims until they exist (`src/content/site.ts`) |
| 2026-11-30 | **Brand: blue theme**, colours from the van and the app icon; small logo = the owner's app-icon concept (house + brush stroke on navy), drawn in SVG | `src/components/Brand.tsx` |
| 2026-11-30 | Heading font changed from Fraunces (serif) to **Archivo**; body stays Source Sans 3; logo lettering uses Permanent Marker | Owner didn't like the serif or its numbers |
| 2026-11-30 | Contact: (774) 452-5245 (van/main), a second cell number (removed from the site 2026-12-14 at the owner's request), paragonpainting@yahoo.com public | The owner's personal email is not shown on the site |
| 2026-11-30 | Services: commercial = smaller jobs case by case; decks and drywall repair kept; **power washing** confirmed by the owner | |
| 2026-11-30 | **Logo = the owner's image, used exactly** (`docs/brand/logo-original.jpg`), background removed for the site (`public/brand/`). The app icon stays the small mark | Replaces the earlier redrawn lettering |
| 2026-11-30 | Milestone 1 split: **1a** (Firebase rules, estimate saving, tests) done; **1b** staff sign-in with two-step, owner role, admin reading real leads, App Check, first deploy | 1b needs the real Firebase project |
| 2026-11-30 | **Portfolio uses the owner's real photos** (16 sent): 6 starter projects + a crew photo, stored in `public/projects/` after removing all photo metadata (one original had GPS) and blurring a visible house number. Original files are not kept in the repository | Towns, dates and details to be added by the owner in the dashboard |
| 2026-11-30 | **Projects are edited in the dashboard** (Projects & map): owner/admin add, edit, hide, reorder and delete projects; the town puts a project on the map; changes show on the site within about a minute | Starter projects show until the owner adds them to the editor |
| 2026-11-30 | **Two-step sign-in removed** by the owner (needs a paid upgrade). Staff use email + password; owner can be claimed only once | Free option for later: Google sign-in with Google's 2-Step Verification |
| 2026-11-30 | Firebase project created: **paragon-611c8**; web app "Paragon website" | Public web settings in `apphosting.yaml`; Google Analytics was switched on at creation but the site does not load it |
| 2026-12-02 | **Checklist system + jobs** (owner's master spec, priority 1): jobs numbered from #101 with Current/Future/Past lists; reusable checklist templates (10 built-in from the spec) copied onto jobs; items can require photos, measurements, quantities or notes, be assigned to someone, and record who ticked them and when; templates marked "required to finish" block completing a job | Copies, not links: editing a template never changes a checklist already on a job |
| 2026-12-02 | New staff role **crew** (painters): see only their assigned jobs; no leads, quotes or internal notes. Quote and internal notes stored separately (`jobs/{id}/private/office`) so crew can't read them | Owner + 2 staff now; more later |
| 2026-12-02 | Customer portal, calendar, performance dashboard, notifications: **later**, in that order after checklists are in use | Spec puts checklists first; timeline entries already marked staff-only vs shareable for the portal |
| 2026-12-02 | **Calendar** built from job start/completion dates (no separate schedule records), so jobs, the Jobs lists and the calendar can never disagree. Checklist due dates and per-day crew assignments: later, if needed | Keeps one source of truth |
| 2026-12-02 | **Customer portal sign-in: emailed link**, no passwords (owner's choice). Jobs matched by the email on the job. Only email-link sessions are marked for the portal, closing a known account-takeover trick | Free on the current Firebase plan |
| 2026-12-02 | **Customers see their quote** once the office presses "Show … to the customer" on the job (owner's choice); crew still never see prices | Stored separately from the office quote, so editing the quote doesn't change what the customer sees until it's re-shared |
| 2026-12-09 | **Website look:** navy and primer panels instead of a plain white page | Owner: "the white page is just boring" |
| 2026-12-10 | **Homepage follows the owner's reference image** (photo hero, service icon strip, before/after row, navy band); brush-stroke decoration and snap scrolling removed ("make it clean and high quality") | Hero photo cut from the owner's mockup; a full-size version would be sharper |
| 2026-12-09 | **Estimates (to build next):** price shown as a range, +10% for priority, $500 minimum, rates editable on a Pricing page, commercial/other priced after a visit, add-ons from a preset list; owner accepted the starting rates proposed in chat. **Color tool:** Sherwin-Williams only | AI photo analysis wanted later |
| 2026-12-14 | Only (774) 452-5245 is shown; "Rough draft" bar removed (the site stays hidden from search engines until launch); footer uses a typographic wordmark instead of the logo image | Owner's list, priority 1 |
| 2026-12-14 | **Real interactive map**: Leaflet with OpenStreetMap tiles (switched from CARTO, which began requiring an API key); no API key or account; scroll-zoom only after clicking the map, and a "tap to explore" cover on phones so the page scrolls normally | Attribution to OpenStreetMap and CARTO is shown on the map, as their terms require |
| 2026-12-14 | **Automatic preliminary estimates**: range (±15%) from the approved rates, +10% priority, $500 minimum; commercial/"other" after a visit; shown only after the customer acknowledges it is an estimate, not a final price; then "more accurate estimate" or "in-person inspection". Rates editable on Settings | Owner's list, priority 2 |
| 2026-12-14 | **Accuracy tracking**: each request stores the automatic estimate; staff add their quote and the accepted price; Estimates → Accuracy shows the average and typical difference | Kept simple on purpose; tune rates as data comes in |
| 2026-12-14 | **Test mode** for staff (`/estimate?test=1`), stored apart from leads, no emails | |
| 2026-12-14 | **Email notifications** via the owner's own mailbox + app password (no paid email service, no domain needed); recipients editable, starting with paragonpainting@yahoo.com and groccia07@gmail.com | Until set up, requests are on the dashboard only. Before this, **no emails were being sent at all** |
| 2026-12-14 | Wall condition options: Good – ready for paint / Needs sanding / minor repairs / patching / significant repairs; added house size and "very tall" ceilings | |
| 2026-12-14 | **Staff app**: dashboard installs to the home screen as "Paragon Staff" (opens on Today); phones get a bottom tab bar (Today, Jobs, Photos, Calendar, More); public header/footer hidden on staff pages; placeholder "later" menu items removed | Owner: simple, app-like, phone first |
| 2026-12-14 | **Job photos**: before/after/in progress per job, uploaded from phones (resized, location removed), staff-only; owner/admin tick the best and create a portfolio draft from them | No offline mode yet (would need a service worker); uploads need a signal |
| 2026-12-14 | **New logo: "Roller P"** (owner's pick of three): a "P" drawn as a paint roller in a rounded tile, beside "Paragon / Painting & Power Washing". Navy tile on light backgrounds, blue tile on navy. Used in the footer, browser tab and staff app icon. **The header keeps the owner's original brush logo** (owner: "go back to old logo on the top of the page") | The hero photo's T-shirt still shows the old logo until a new photo is available |
| 2026-12-14 | **Example before/after photos** (AI-generated with Figma, owner's choice) for cabinets, ceilings, exterior siding and power washing. Shown **only on service pages**, labelled "Example" with a note that they are not Paragon projects; never in Our Work or on the map | Showing invented jobs as real work would mislead customers (and risk advertising rules). Replace with real photos as they come in (src/content/examples.ts) |
| 2026-12-14 | Colour tool built as a tap-to-select recolour that runs in the browser only (no photo upload, no paid API); Sherwin-Williams colours only, hex values approximate, "not affiliated" note | Real AI wall detection could come later with the AI photo checks |
| 2026-12-14 | Home "Our Work" row = office accent walls, boiler room floor, lakefront deck (`HOME_WORK_SLUGS` in `shared/projects.ts`); the bay-window living room stays in Our Work | Owner's answer |
| 2026-12-14 | **No Connecticut** on the map or town pages for now (owner: "dont do ct") | |
| 2026-12-14 | Colour tool recognition will run **on the phone** (free models, photos stay on the device), not a paid online service | Owner's choice |

## Still open
- Domain name (check availability; short and spellable matters more than including "network")
- The three crew members' employment status (W-2?)
- Past job photos (owner gathering them) and past prices for the pricing engine
- Reference site screenshots (objectivetrading.info vs agentictrading.info)

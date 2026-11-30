# Project state

_Last updated 2026-11-30._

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

## Not done yet
- Successful deploy (needs this update merged), App Hosting set-up, owner's first sign-in (docs/FIREBASE_SETUP.md §8).
- Email to the owner on each new request; App Check.
- Placeholder photos, sample projects and reviews; schematic map; no HIC/lead-safe numbers yet.
- Online deposits deliberately left out.

## Next recommended action
Firebase project paragon-611c8 created and web settings added (apphosting.yaml). Owner confirms
steps 3–4 (sign-in methods incl. two-step, database, storage). Then deploy set-up and Milestone 1b.

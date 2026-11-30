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

## Not done yet
- Milestone 1b: staff sign-in with two-step (TOTP), owner role set-up, admin reading real leads,
  App Check, notification email to the owner on a new request, first deploy. Needs the real project.
- Placeholder photos, sample projects and reviews; schematic map; no HIC/lead-safe numbers yet.
- Online deposits deliberately left out.

## Next recommended action
Firebase project paragon-611c8 created and web settings added (apphosting.yaml). Owner confirms
steps 3–4 (sign-in methods incl. two-step, database, storage). Then deploy set-up and Milestone 1b.

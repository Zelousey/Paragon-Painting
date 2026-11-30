# Project state

_Last updated 2026-11-30._

## Done
- Planning docs moved from the Zelos repository (`docs/planning/`).
- Rough-draft site (Next.js 16, React 19, TypeScript, CSS Modules, self-hosted Fraunces + Source Sans 3):
  home, services (9), portfolio + project pages, service-area map, town pages (20), about, careers form,
  contact, 5-step estimate questionnaire, admin dashboard preview, roller loader, before/after slider.
- Checked in Chromium at 1366 px and iPhone 13 size: no page errors, no horizontal overflow on 8 pages; the
  estimate flow tested end to end (validation, photo type rejection, branch questions, review, submit screen).

## Not done / placeholders
- No backend: nothing is stored or sent. Photos only preview in the browser.
- Placeholder photos (striped colour panels), sample projects and reviews, placeholder phone/email/HIC/licence.
- Map is a schematic SVG (real MapLibre map in Milestone 7).
- Logos are SVG recreations of the van lettering and the app-icon concept (see `/brand`, not linked from the site).
- No HIC number or lead-safe licence yet, so none is shown.
- No automated test suite yet (Playwright + axe planned in M1–M3).
- Online deposits deliberately left out (owner decision).

## Next recommended action
Owner reviews the draft and sends: logo file, HIC number, lead-safe firm licence number, insurance wording,
phone/email, which services to keep, and any real project photos. Then Milestone 1: Firebase project,
auth with staff MFA, Firestore/Storage rules with emulator tests, and the estimate form saving for real.

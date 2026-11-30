# Zelos Reference Audit & Painting Design/Motion Plan (v0.1)

## 1. What I could and couldn't access

- **Accessed:** the full `zelousey/zelos` repository (classic site of ~60 HTML pages, the React app in `webapp/`, Cloud Functions in `functions/`, Firestore/RTDB rules, rule tests, CI, docs).
- **Not accessed:** objectivetrading.info and agentictrading.info (both blocked by this session's network). The repository's `CNAME` says **agentictrading.info**, not objectivetrading.info. Please confirm which site you meant, and send screenshots or a screen recording of the intro and landing page you like; I judged the visuals from code only.

## 2. Security: reuse / adapt / don't copy

| Zelos practice (where) | Verdict for the painting platform |
|---|---|
| "Treat frontend as attacker-controlled; server decides prices, balances, permissions" (`SECURITY_CHECKLIST.md`, `CLAUDE_START.md`) | **Reuse as-is.** Prices, statuses, review eligibility, consents and roles are server-written only |
| Deny-by-default rules, client writes blocked on sensitive collections, comments explaining every rule (`firestore.rules`) | **Reuse the approach**; re-implement as Postgres row-level security for the new data shape |
| Emulator-based rule tests (`tests/rules/`) and e2e tests for things like account deletion | **Reuse the habit**: write RLS tests for every role in M1 |
| CI: syntax, unit tests, JSON parse, "no secret files committed" (`.github/workflows/ci.yml`) | **Reuse**, plus type check, lint, Playwright + axe, and dependency audit |
| Per-account daily limits on messages (`functions/feedback.py`) | **Reuse the pattern** for estimate submissions and uploads, plus a CAPTCHA (Turnstile) because ours are public, unauthenticated forms |
| Admins = a hand-added `admins/{uid}` doc checked on the server (`functions/main.py`) | **Improve:** real `user_roles` table, scoped roles, MFA required for staff, role changes in the audit log |
| Profile photos stored as base64 data URLs in user docs (`validPhoto` in `firestore.rules`) | **Don't copy.** Photos go in private object storage with renditions and signed URLs |
| No general audit log found | **Add:** append-only `audit_log` from day one |
| No Content-Security-Policy found in the HTML | **Add** CSP and security headers |
| No App Check / bot protection found on callable functions | **Add** Turnstile + rate limits on public endpoints |
| `functions/main.py` is a single ~9,300-line file | **Improve:** split by domain (estimating, projects, media, crm) |
| Docs culture: `PROJECT_STATE.md`, `docs/HANDOFF.md`, decision log, "talk → research → decide → confirm → implement" | **Reuse.** The painting repo gets the same `PROJECT_STATE.md` / `HANDOFF.md` / `DECISIONS.md` set |

## 3. Design & engineering: reuse / improve / build new

| Area | Zelos today | For painting |
|---|---|---|
| Tokens | Colour, surface and motion tokens in `zelos-theme.css` / `webapp/src/styles/tokens.css`; motion vocabulary 120/180/260 ms with named easings | **Reuse the token system and motion scale**, with a new palette |
| Theme | Dark-first, electric-blue accent, IBM Plex Sans/Mono: right for trading | **Don't reuse the look.** Painting = light, warm, photography-led (see §4) |
| Components | Own components, no UI library (`webapp/src/ui`: Button, Field, Sheet, Tabs, Skeleton, Toast, States) | **Reuse the philosophy** (no generic UI kit) and port Skeleton/Sheet/Toast patterns |
| Fonts | Classic site loads Google Fonts; the app self-hosts (inconsistent) | **Self-host** fonts from the start |
| Page transitions | View Transitions API cross-fade + reduced-motion overrides | **Reuse** for the public site |
| Launch splash | Painted in `index.html` before JS loads, hidden after ~1.1 s (0.5 s reduced motion) (`webapp/src/lib/splash.ts`), shown once per visit | **Reuse the mechanics** for the logo intro, but show it only on the first visit of a session, and never on deep links from QR codes (those people want the estimate immediately) |
| Scroll reveals | `data-reveal` IntersectionObserver with a reduced-motion fallback (`index.html`) | **Reuse** for the portfolio, sparingly |
| Architecture | Two front ends (classic HTML + SPA) running in parallel | **Avoid**: one Next.js app from day one, server-rendered for SEO |
| Module registry | `webapp/src/app/modules.ts` drives navigation and routes | **Reuse** for the admin dashboard (modules switched on per phase/role) |
| Testing | Vitest + Playwright + axe | **Reuse** |
| Onboarding | Short steps, asks only what's needed, tours after sign-in | **Apply** to the estimate flow: no account needed, magic link afterwards, progress saved |

## 4. Painting visual identity (proposal; DECISION)

- **Feel:** an established local trade firm with modern standards. Think architectural portfolio, not tech startup.
- **Type:** a confident serif or grotesque for headlines (e.g. a Söhne/Inter-class sans or a restrained serif such as Fraunces at low contrast), plus a highly readable sans for body text. Big, tight headlines; generous line height in body text.
- **Colour:** warm off-white paper background, deep ink (near-black navy or green-black), a single brand accent taken from a real paint colour we choose, used only for primary actions ("Get an Estimate") and small markers. Photos provide the colour.
- **Shape:** square or 2–4 px corners, hairline borders, very little shadow. No bubbly cards. Grids that look like a printed portfolio.
- **Photography:** full-bleed before/after, consistent crop ratios (4:5 mobile, 3:2 desktop), real crews (with consent).
- **Primary action:** "Get an Estimate" is fixed in the header on desktop and a bottom bar on mobile, everywhere except inside the questionnaire itself.

## 5. Painting-specific motion (used deliberately, all respecting reduced motion)

| Interaction | Where | Behaviour | Budget |
|---|---|---|---|
| **Roller loader** | Estimate submit, photo processing, portfolio project open | SVG roller dips in the tray, makes one stroke that fills a progress bar; loops only if work is still pending | 900 ms per loop, CSS/SVG only (~3 KB); reduced motion → static bar |
| **Logo intro** | First visit of a session on Home only | Logo drawn as one brush stroke, then the hero photo fades up | ≤ 1.0 s, skippable, never blocks interaction; skipped for `/r/` links and returning visitors |
| **Roller reveal on before/after** | Project pages and Home | Scroll or drag moves a roller line across the photo, revealing "after" behind it (an accessible slider underneath: keyboard arrows, aria-valuenow) | Uses the image itself, no video |
| **Upload "fresh coat" thumbnails** | Questionnaire step 2 | Each thumbnail gets a short wet-paint sheen once it's safely uploaded, meaning "saved" | 300 ms |
| **Paint-swatch step indicator** | Questionnaire progress | Steps are swatches that fill as you go | 180 ms |
| **Brand stroke underline** | Section headings, links on hover | A brush-stroke underline draws in | 260 ms |
| **Skeletons** | Gallery, map, dashboard tables, reviews | Fixed-size placeholders matching the final layout, so nothing jumps | – |
| **Visualizer (later)** | "See it in a new colour" (Phase 2+ experiment) | The roller stroke passes over the uploaded photo and shows a recoloured preview, labelled "Illustration only, actual colours vary" | Needs a segmentation model; evaluate cost and accuracy first |

Not doing: parallax everywhere, scroll-jacking, animated counters on every number, cursor followers, long intros.

## 6. Build now vs wait

| Build in Phase 1 | Phase 2 | Phase 3+ / after legal review |
|---|---|---|
| Website, services, portfolio, map, town pages | Automated follow-ups and reminders | Contractor applications and verification |
| Photo estimate + private photo storage and backups | Instant preliminary ranges (once the engine is calibrated) | Contractor dashboard, matching, lead distribution |
| Leads, customers, quotes, projects, admin | Review system with crew ratings + profiles | Memberships, lead fees, payments to others |
| Basic crew calendar and capacity view | Capacity forecasting and recruitment funnel | Regional admin, multiple service areas |
| Employment application (basic pipeline) | Skills assessments, training ladder | Paint supplier programs, materials |
| `/r/` source tracking, campaign codes, paint-can label printing | Campaign dashboard, NFC, partner CRM | Advanced market analytics, software product |
| Roller loader, logo intro, before/after reveal, skeletons | Colour visualizer experiment | |
| Basic review collection (token-based, one per project) | | |

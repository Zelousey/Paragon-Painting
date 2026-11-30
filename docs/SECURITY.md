# Security and data model (Milestone 1)

## Rules in one paragraph
Browsers never write business data. The estimate form signs the visitor in anonymously, uploads
photos into a folder only they can write to (and can't read back), then calls the `submitEstimate`
Cloud Function. The function re-validates everything with the same code as the form
(`shared/estimateValidation.ts`), checks the photos from Storage itself, applies daily limits, copies
the photos to a server-only folder, and writes the records with an audit-log line in one batch. Staff
can read leads only with a staff role (set by a function) **and** two-step sign-in. Nobody can write
leads, customers, the audit log or counters from a browser, including the owner.

## Collections
| Collection | Holds | Read | Write |
|---|---|---|---|
| `estimateRequests` | One per request: ref (EST-YYYY-NNNN), status, project types, answers, photos, source | staff + 2-step | functions only |
| `customers` | Name, email, phone, contact preference, SMS consent (with the wording and time) | staff + 2-step | functions only |
| `properties` | **Exact address** (private), town, year-built answer | staff + 2-step | functions only |
| `auditLog` | Append-only log of important actions | owner + 2-step | functions only |
| `users` | Staff profiles | self, owner | functions only |
| `counters`, `rateLimits` | Reference numbers, daily limits (hashed keys) | nobody | functions only |
| `publicProjects` | Portfolio projects (title, town, photos, wording, published) | anyone if published; staff + 2-step all | **owner/admin + 2-step**, every field checked by the rules; each change logged by `onProjectWrite` |
| `publicReviews` | Website reviews (later) | anyone | functions only |

## Storage
| Path | Who |
|---|---|
| `estimate-uploads/{uid}/{draftId}/{n}-{name}` | create only, by that visitor; images ≤ 25 MB; no overwrite/read/delete |
| `estimates/{requestId}/originals/…` | staff + 2-step read; never written from a browser; never overwritten |
| `public/projects/{projectId}/…` | anyone reads; owner/admin + 2-step add (JPEG/WebP ≤ 15 MB, no overwrite) or delete. Photos are resized and stripped of metadata (incl. GPS) in the browser before upload |

## Staff roles
`owner` (claimed once by an account on `OWNER_EMAILS`, with two-step sign-in), `admin`, `estimator`
(given by the owner through `setStaffRole`). Roles are token claims set only by functions; removing a
role also signs that person out everywhere. Every role change is in the audit log.

## Abuse limits
3 submissions a day per visitor, per phone number and per email (Eastern time). App Check (reCAPTCHA)
is wired as a switch (`ENFORCE_APP_CHECK`) and turned on once the real site key exists.

## Tests
`npm run test:emulators` runs 41 tests: validation, every rule above (allowed and denied cases), and
an end-to-end submission (anonymous sign-in → uploads → function → records, photos, audit line,
rate limit), and the owner/role functions refusing anyone they should. A real-browser run of the form on a phone-sized screen also passed on 2026-11-30.

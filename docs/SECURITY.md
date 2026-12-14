# Security and data model (Milestone 1)

## Rules in one paragraph
Browsers never write business data. The estimate form signs the visitor in anonymously, uploads
photos into a folder only they can write to (and can't read back), then calls the `submitEstimate`
Cloud Function. The function re-validates everything with the same code as the form
(`shared/estimateValidation.ts`), checks the photos from Storage itself, applies daily limits, copies
the photos to a server-only folder, and writes the records with an audit-log line in one batch. Staff
can read leads only with a staff role (set by a function) (signed in with their email account). Nobody can write
leads, customers, the audit log or counters from a browser, including the owner.

## Collections
| Collection | Holds | Read | Write |
|---|---|---|---|
| `estimateRequests` | One per request: ref (EST-YYYY-NNNN), status, project types, answers, photos, source | signed-in staff | functions only |
| `customers` | Name, email, phone, contact preference, SMS consent (with the wording and time) | signed-in staff | functions only |
| `properties` | **Exact address** (private), town, year-built answer | signed-in staff | functions only |
| `auditLog` | Append-only log of important actions | owner | functions only |
| `users` | Staff profiles (email, display name, role) | self, any staff member (to show who is assigned) | functions only |
| `counters`, `rateLimits` | Reference numbers, daily limits (hashed keys) | nobody | functions only |
| `publicProjects` | Portfolio projects (title, town, photos, wording, published) | anyone if published; signed-in staff all | **owner/admin**, every field checked by the rules (edit audit log: to be re-added) |
| `jobs` | Internal jobs (#101, #102 …): title, status, customer contact, address, dates, assigned crew uids, lead it came from. **No money** | office staff; crew only if their uid is in `assigned`; the customer whose email matches `customerEmail` (portal session) | office staff create/edit (every field checked; job number can't change); owner/admin delete |
| `jobs/{id}/private/office` | Quote and internal notes | office staff only (never crew) | office staff |
| `jobs/{id}/checklists` | Checklists copied from templates onto the job: items, ticks, who/when, notes, values, photos, supplies | office staff; assigned crew | office staff create/edit/remove; **assigned crew may only change items** (same number of items) and the finished time |
| `jobs/{id}/activity` | Job timeline (created, status changes, checklist ticks, notes). `internal: true` = staff only | office staff; assigned crew; the customer sees entries with `internal: false` | append-only by office or assigned crew, signed with their own uid and the server time; nobody edits or deletes |
| `jobs/{id}/shared/quote` | The quote (and a note) the office chose to show the customer | office staff; that job's customer (portal session) | office staff |
| `jobs/{id}/messages` | Messages between the office and the customer | office staff; that job's customer | office (as staff) or the customer (as customer), signed with their uid and server time; nobody edits or deletes |
| `estimateRequests` (review fields) | `status`, `staffQuote`, `acceptedPrice`, `staffNote` | signed-in staff | **office staff may change only these fields** (type and range checked); everything the customer sent, and the automatic `estimate`, stay server-only |
| `jobs/{id}/photos` | Before/after/in-progress photos taken on the job (files in Storage `jobs/{id}/photos/`) | office staff; assigned crew | anyone who can see the job adds (signed as themselves); the uploader or office staff relabel or delete; file paths can't be changed. Owner/admin can copy chosen photos into a portfolio draft |
| `testEstimates` | Staff sandbox submissions (estimate form in test mode). Never real leads, no customer records, no emails | any staff | written only by `submitEstimate` (caller must be signed-in staff); office staff may delete |
| `settings/pricing` | The rates behind automatic estimates (`config`) | office staff | owner/admin |
| `settings/notifications` | Who gets new-request emails | office staff | `saveMailSettings` function only |
| `privateSettings/mail` | The mailbox and **app password** used to send notification emails | **nobody** (no rule) | `saveMailSettings` function only (owner/admin) |
| `checklistTemplates` | Reusable checklist templates | any staff | office staff |
| `counters/jobs` | Next job number | office staff | office staff, only +1 at a time (in a transaction) |
| `publicReviews` | Website reviews (later) | anyone | functions only |

## Storage
| Path | Who |
|---|---|
| `estimate-uploads/{uid}/{draftId}/{n}-{name}` | create only, by that visitor; images ≤ 25 MB; no overwrite/read/delete |
| `estimates/{requestId}/originals/…` | signed-in staff read; never written from a browser; never overwritten |
| `jobs/{jobId}/…` | any signed-in staff member (office or crew) reads and adds checklist photos (JPEG/WebP ≤ 15 MB, no overwrite, no delete). Resized and stripped of location data in the browser |
| `public/projects/{projectId}/…` | anyone reads; owner/admin add (JPEG/WebP ≤ 15 MB, no overwrite) or delete. Photos are resized and stripped of metadata (incl. GPS) in the browser before upload |

## Staff roles
`owner` (claimed **once** by an account on `OWNER_EMAILS`; later claims are refused), `admin`, `estimator`
and `crew` (given by the owner through `setStaffRole`, with an optional display name). "Office staff" =
owner, admin, estimator: they see leads, customers, all jobs and money. **Crew** see only the jobs
they're assigned to, can tick checklist items, add notes/photos and timeline updates, and never see
leads, customer records outside their jobs, quotes or internal notes. Roles are token claims set only by functions; removing a
role also signs that person out everywhere. Every role change is in the audit log.

## Abuse limits
3 submissions a day per visitor, per phone number and per email (Eastern time). App Check (reCAPTCHA)
is wired as a switch (`ENFORCE_APP_CHECK`) and turned on once the real site key exists.

## Tests
`npm run test:emulators` runs 82 tests (13 for jobs/checklists/crew, 9 for the customer portal and its sign-in marking): validation, every rule above (allowed and denied cases), and
an end-to-end submission (anonymous sign-in → uploads → function → records, photos, audit line,
rate limit), and the owner/role functions refusing anyone they should. A real-browser run of the form on a phone-sized screen also passed on 2026-11-30.

## Two-step sign-in: removed (2026-11-30)
The owner removed it because authenticator-app codes need a paid Firebase upgrade. Staff sign in with
email + password. To compensate: use a long, unique password; set a password policy in Firebase →
Authentication → Settings → Password policy (free); remove staff roles the day someone leaves. A free
alternative with two-step is "Sign in with Google" using Google accounts that have Google's own 2-Step
Verification turned on: ask Claude to switch staff sign-in to that.

## Known limits of the job rules (2026-12-02)
- **"A job can't be completed until its required checklists are done" is enforced by the dashboard, not
  the database rules**: rules can't look inside a job's checklists. Only office staff can change a job's
  status at all, so the risk is an office user bypassing the screen on purpose. A server function can
  enforce it later if needed.
- Assigned crew could, by bypassing the screen, reword a checklist item or change its required/photo
  flags (the rules check they keep the same number of items, not each item's wording). Every tick is
  stamped with who did it and when, and the timeline records changes.
- Job photos are readable by any staff member, not only the assigned crew (Storage rules can't read the
  job's crew list cheaply). They are never public.

## Customer portal (2026-12-02)
Customers sign in at `/portal` with an **emailed sign-in link** (no password). They see jobs whose
`customerEmail` equals their sign-in email (stored lowercase), the shared quote, updates not marked
staff only, and messages. Never: the office quote/internal notes, checklists, staff-only updates,
other customers' jobs, leads.

**Why the `portal` session mark:** an email-link sign-in looks the same to the rules as a password
sign-in (both report `password`), and a stranger can put a password on an account with a customer's
email before the customer ever signs in (for example by adding a password to an anonymous session).
When the customer's link then verifies the email, the stranger's password would still work. So the
`markPortalSession` sign-in check (`functions/src/authBlocking.ts`, a Firebase Authentication
"before sign-in" function) adds `portal: true` **only to sessions started from an emailed link**,
and the rules require it. Proven in `tests/portalSignIn.test.ts` (the attack, end to end) and
`tests/portal.rules.test.ts`.

Notes:
- The sign-in check runs on **every** sign-in (staff, anonymous estimate visitors, customers). It is
  trivial and never refuses anyone, but if it were unreachable Firebase would refuse sign-ins, so a
  failed deploy of it shows up as sign-in errors.
- If Firebase ever labels email-link sign-ins differently, customers simply won't see their jobs
  (fails closed), not the reverse.
- Email link must be switched on in the Firebase console: Authentication → Sign-in method →
  Email/Password → "Email link (passwordless sign-in)".

## Preliminary estimates and email (2026-12-14)
- The price range is calculated **on the server** (`submitEstimate`, using `shared/pricing.ts` and the
  owner's saved `settings/pricing`) and stored with the request, so a customer can't change what staff see.
- **Test mode** (`/estimate?test=1`): only accepted from a signed-in staff session with a role; stored
  in `testEstimates`; skips daily limits, customer records and emails; test photos are deleted.
- **Follow-up** (`estimateFollowUp`): only the visitor whose session sent the request can add
  "more accurate estimate" / "inspection" to it.
- **Email** is sent with the owner's own Gmail/Yahoo mailbox and an app password (not the account
  password). The app password is stored in `privateSettings/mail`, which has no Firestore rule (so
  no browser can read or write it) and is never returned by any function. Revoking the app password
  in the email account stops sending immediately. A failed email never loses a request: it is saved
  first and always shows in Leads.

## Staff sign-in on phones (2026-12-14)
Staff sessions use Firebase's standard device storage: a staff member stays signed in on that phone
or computer until they press **Sign out** (with a confirmation), and reopening the site or the
installed app goes straight to the dashboard. Signing in needs the account's email and password;
roles still come only from server-set claims, so a stolen session can be ended by removing the
person's role (which also signs them out everywhere). On a shared computer, sign out when done.

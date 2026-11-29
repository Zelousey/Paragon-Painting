# Painting Platform: Foundation Plan (v0.1, draft for owner review)

Status: **proposal. Nothing here is approved or built.** Items marked **DECISION** need the owner's call.
Date: 2026-11-29. Companion docs: `02_LEGAL_RESEARCH.md`, `03_GROWTH_MARKETING_OPERATIONS.md`, `04_ZELOS_AUDIT_AND_DESIGN.md`.

---

## 0. Assumptions (correct any that are wrong)

1. One legal entity today (or a sole proprietorship). Three people: is everyone a W-2 employee, or are some 1099? (This matters a lot; see legal doc §2.)
2. Mostly residential work, some commercial. **Based in Holland, MA; service area about 30–40 minutes' drive** (see `05_SERVICE_AREA.md`).
3. Real project photos exist or can be collected from now on. Before/after pairs are rare today.
4. No pricing rate card has been written down yet. Pricing lives in the estimator's head.
5. **Brand: Paragon Painting** (logo coming from the owner; domain not chosen yet). "The Company" below means Paragon Painting.
6. Budget: low fixed monthly cost (under about $150/month for software in Phase 1), with spending tied to results.
7. The owner works with Claude remotely, approves decisions, and wants documentation kept in the repository.

---

## 1. Business architecture

### Recommendation: one brand, three layers, switched on in order

```
Layer 1  THE COMPANY (now)       own crews, own customers, own contracts. Everything in Phase 1–3.
Layer 2  MANAGED NETWORK (later) the Company still contracts with the homeowner; vetted, insured,
                                 registered subcontractor BUSINESSES do some jobs under our quality
                                 standards, warranty and communication. (Option B)
Layer 3  REFERRAL / SOFTWARE     only if Layer 2 works and counsel approves: lead referral to
         (maybe never)           independent firms (Option A), sold under a SEPARATE brand or
                                 entity, and/or the software sold to other painting companies.
```

**Why Option B (managed network) before Option A (lead referral):**

| Question | A: Lead referral | B: Managed network |
|---|---|---|
| Who quotes and sets the price | Contractor | The Company (the contractor bids to us or works to our price list) |
| Who signs with the homeowner | Contractor | The Company |
| Who gets paid | Contractor (we get a lead fee) | The Company, which pays the sub |
| Workmanship, complaints, warranty | Contractor; our brand still takes the blame | The Company (backed by the sub's agreement and insurance) |
| Who talks to the homeowner | Contractor | The Company owns the thread; the sub talks on site |
| Who owns the relationship | Shared, mostly the contractor | The Company |
| Customer experience | Inconsistent | Consistent: same quote format, same portal, same warranty |
| Revenue per job | Small ($20–$150 lead fee) | Margin on the whole job (typically 15–30%) |
| Main legal risks | Possible HIC/consumer-protection exposure as a "referral service"; lead-fee disclosures | Misclassification (c.149 §148B), workers' comp liability for uninsured subs (c.152 §18), HIC contract rules, lead-safe (RRP) firm licensing |

Option B gives the smoothest customer experience and protects the brand, but the subs have to be **real independent businesses** (their own entity, HIC registration where required, general liability and workers' comp insurance, other customers, their own tools). Using individual painters doing the same work our crew does, called "contractors", is the classic misclassification pattern in Massachusetts, because prong B of the three-part test is very hard to pass. **Individuals should be hired as employees; businesses can be subcontracted.** This is the single most important structural point. Confirm it with counsel.

**Entity structure (DECISION, with attorney and CPA):** run the painting company as an LLC now. When Layer 3 is real, consider a separate entity for the marketplace or software, so painting liability and marketplace liability don't mix. Don't create it early.

---

## 2. Website architecture (sitemap)

Public site, built server-rendered for search engines and speed (see §8).

```
/                              Home
/estimate                      Get an Estimate (photo questionnaire, the main call to action)
/estimate/status/:token        Check a request's status (magic link, no password needed)
/services                      All services
  /services/interior-painting
  /services/exterior-painting
  /services/cabinet-painting
  /services/trim-and-doors
  /services/ceilings
  /services/decks-and-fences
  /services/drywall-repair
  /services/commercial-painting
  /services/specialty          (wallpaper removal, epoxy floors, etc. only if offered)
/work                          Portfolio (filter by type and town)
  /work/:project-slug          Project case study: before/after, scope, town, review
/map                           Interactive project map (also embedded on Home)
/areas                         Towns we serve
  /areas/:town                 Town page: projects, reviews, services there (local SEO)
/reviews                       Verified reviews, each linked to a completed project
/about                         Story, crew, standards, insurance and registration numbers
/process                       How it works: estimate → quote → schedule → paint → walkthrough → warranty
/warranty                      Warranty terms in plain language
/lead-safe                     Pre-1978 homes: how we work lead-safe (trust signal and a legal duty)
/careers                       Join the crew (employment application, Phase 1)
  /careers/apply
/partners                      For realtors, property managers and contractors: refer work to us (Phase 2)
/contact
/privacy  /terms  /accessibility
/r/:code                       Campaign / QR / NFC / referral redirect (records the source, then redirects)

/portal                        Customer portal (magic-link sign-in): my requests, quotes, accept/sign,
                               schedule, photos, invoices, review (Phase 1 basic, Phase 2 full)
/admin                         Business dashboard (staff only, MFA)
/crew                          Crew mobile view: today's jobs, upload photos, notes (Phase 1 basic)
```

Page purposes in brief: **Home** builds trust in about five seconds (real photos, reviews, the town count from the map, insurance and registration) and pushes to `/estimate`. **Services** pages each answer "do you do this, what does it cost roughly, what does it look like" with real projects of that type. **Work** and the project pages are proof. **Areas** pages are the local SEO engine, one per town with real content, never doorway pages. **Process, warranty and lead-safe** remove fear. **Careers** feeds the hiring pipeline. **/r/** makes every sticker, sign and card measurable.

---

## 3. Customer journey

```
ARRIVE  Google / sticker QR / yard sign / referral / partner
  │     /r/:code records the source (campaign, referrer, project) → sets first-party attribution
  ▼
TRUST   Home → Work / Map / Reviews (proof near them: "14 projects in Newton")
  ▼
REQUEST /estimate: 5 short steps, about 3–5 minutes, mobile camera, saves progress
  │     → instant on-screen confirmation + email/SMS: "Received. A person reviews every photo.
  │       Expect a reply by <date from capacity rules>."
  ▼
TRIAGE  Admin: new lead → reviewing. The system shows: completeness, AI photo notes (surfaces,
  │     visible damage, missing angles), pre-1978 flag, rough preliminary range, capacity.
  │     Possible outcomes: request more photos · book a site visit · send a quote · decline politely
  ▼
QUOTE   A versioned quote with Basic / Standard / Premium options, scope, exclusions, timeline window,
  │     deposit terms, lead-safe disclosure if pre-1978, and the legally required contract terms.
  │     Sent by email/SMS link → portal. Status: estimate sent → awaiting customer.
  │     Follow-ups at day 2 / 5 / 10 (Phase 2 automates this). Questions go into one message thread.
  ▼
ACCEPT  Customer picks an option → signs online → pays the deposit (within the legal limit)
  │     → status accepted. Scheduling offers ONLY dates the capacity calendar shows as free.
  ▼
SCHEDULE  scheduled → reminders at 7 days and 1 day; prep checklist (move furniture, pets, parking)
  ▼
WORK    in progress → the crew uploads before/progress photos from /crew; the customer sees
  │     updates; any change order is written, priced and signed in the portal
  ▼
FINISH  Walkthrough + punch list → completed → final invoice → leftover paint labeled with the
  │     touch-up sticker (records the colors used, QR to "need another room?")
  ▼
REVIEW  3 days later: review request tied to this project (company + optionally the crew).
  │     Photo-publication consent asked separately. One reminder only. No incentives tied to reviews.
  ▼
RETAIN  Saved color/paint record in the portal · anniversary check-in · referral card (with a
        referral reward NOT tied to leaving a review) · the sticker on the paint can lasts for years
```

Rules: never promise a date without a capacity check; every status change is logged; the customer can always reach a person.

---

## 4. Estimate system

### 4.1 Questionnaire (dynamic; each project type has its own branch)

**Step 1, Project type** (choose several): Interior · Exterior · Cabinets · Trim & doors · Commercial · Other. Plus "Is this home built before 1978?" (Yes / No / Not sure) as a required lead-safe trigger.

**Step 2, Photos.** At least 1, up to 30 per request; camera or library; HEIC/JPEG/PNG/WebP, max 25 MB each; uploaded directly to private storage (resumable); thumbnails show at once. A shot list is suggested for each type ("one wide shot per wall, one close-up of any damage, include a door for scale"). Photos are optional for commercial jobs (allow a "schedule a walkthrough" path instead).

**Step 3, Details** (only the branch for the chosen type):

| Interior | Exterior | Cabinets | Trim & doors | Commercial |
|---|---|---|---|---|
| Rooms (add a room: type, approximate size S/M/L or L×W, ceiling height 8/9/10+/vaulted) | Stories (1/2/3), approx. sq ft or "don't know" | Number of doors and drawers (or kitchen size S/M/L) | Doors (count, panel/flat, both sides?) | Property type, occupied? |
| Surfaces per room: walls/ceiling/trim/doors/closets | Siding type (wood clapboard, shingle, vinyl, stucco, brick) | Current finish (painted/stained/laminate) | Linear feet or room count for baseboards and casing | Approx. sq ft, ceiling height |
| Condition: good / minor patches / cracks or holes / peeling / water damage | Condition: peeling, bare wood, rot (yes/no/unsure) | Island? Glass doors? Hardware change? | Condition | After-hours work needed? |
| Color change: same / light to light / dark to light / light to dark | Include: trim, doors, shutters, deck, garage door | Desired finish | Color change | Recurring (turnovers)? |
| Furniture present? Who moves it? | Height access issues (hills, landscaping) | Remove doors off-site OK? | | Insurance / COI requirements |
| Paint supplied by us or customer; color chosen? | Desired season | | | |

All types: timeline (ASAP / within 1 month / 1–3 months / flexible / specific date), budget band (optional), how did you hear about us (pre-filled from the campaign code).

**Step 4, Contact & location:** name, email, mobile, preferred contact method, project address (autocomplete; the exact address stays private), owner/tenant/manager, best time to call, permission to text (separate checkbox, for TCPA), privacy notice link.

**Step 5, Review & submit** → confirmation screen. Phase 1 shows "A person will review your photos and reply by X." The instant price range appears only after the pricing engine is calibrated (Milestone 9), and only for job types where it has proven accurate.

### 4.2 Three estimate states (shown to the customer and stored as separate records)

| State | Who produces it | What it says | Binding? |
|---|---|---|---|
| **Preliminary range** | Pricing engine from the customer's answers | "Typical range for projects like this: $X–$Y" + what would change it | No. Labeled clearly. |
| **Needs review** | Engine confidence low, or flags (pre-1978, peeling, missing info, out of area) | "We need to look more closely: more photos or a visit" | No |
| **Final quote** | A person, versioned, sent from admin | Exact scope, price per option, terms; it becomes the contract when signed | Yes, once signed |

### 4.3 Pricing engine (design only; rates TBD)

A **deterministic, versioned rate card**, not AI. AI only organizes inputs.

```
for each measured or estimated surface s:
   area_s          = from inputs (L×W×H minus openings) or size-band defaults (S/M/L → sq ft)
   prep_hours_s    = area_s × prep_rate[condition_s] + repair_items × repair_hours
   paint_hours_s   = area_s × coats_s / production_rate[surface_type, method]
   gallons_s       = area_s × coats_s / coverage[product]   (rounded up per color)
labor_hours  = Σ(prep + paint) × complexity_multiplier (height, furniture, occupied, access)
             + setup/cleanup per day + travel_time(zone)
labor_cost   = labor_hours × loaded_hourly_rate (wage + taxes + workers' comp + insurance)
materials    = Σ gallons × price[product line] + sundries % + equipment (lift, sprayer, scaffold)
direct_cost  = labor_cost + materials + lead-safe surcharge (if RRP applies) + disposal
price        = max(minimum_job, direct_cost × (1 + overhead%) / (1 − target_margin%))
range        = price × [1 − u, 1 + u], where u widens with missing info (e.g. 10% → 35%)
```

**Packages** = the same scope at three standards: **Basic** (one coat over the same color where possible, light prep, contractor-grade paint), **Standard** (two coats, full patch and sand, mid-tier paint, 2-year warranty), **Premium** (full prep including caulk and spot-prime, premium paint line, extra protection, 3-year warranty). Warranty lengths are examples only (DECISION).

**Coats rule example:** same color → 1–2; light → dark or dark → light → 2 + primer possible; bare or patched → spot-prime.

**What we need from the owner (Milestone 9):** loaded hourly cost, target margin, minimum job, production rates you actually achieve (sq ft/hr walls, LF/hr trim, doors/day, cabinet doors/day), coverage and price of the paints you use, travel zones, and **10–20 past jobs with actual hours and price** to back-test against. The engine stays hidden from customers until its predictions on past jobs land within ±15–20%.

**AI's role (allowed):** tag photos (room, surface, siding type), flag visible conditions (peeling, water stains, cracks), detect missing angles, check answers against photos ("you said 1 room; photos show 3"), draft the internal summary. **Not allowed:** inventing measurements, setting prices, or saying anything to the customer without review. AI output is stored as *suggestions* with a model/version tag, never as facts.

### 4.4 Estimate management states

`lead_status`: new → reviewing → info_requested → site_visit_scheduled → quote_sent → awaiting_customer → accepted | declined | expired | lost(reason).
Follow-up tasks are created automatically per state (manual in Phase 1, automated in Phase 2). Decline reasons are captured (price, timing, went with someone else, no response), which is valuable data.

---

## 5. Administrative system

### 5.1 Dashboard (Phase 1 sections in **bold**)

**Overview** (today: new leads, quotes awaiting, jobs this week, backlog in crew-days, revenue month to date) · **Leads** (pipeline board + list) · **Estimates & quotes** · **Projects** (scheduled / active / completed, one record per job) · **Schedule & capacity** (calendar by crew) · **Customers** · **Photos & portfolio** (publish workflow) · **Project map** (private exact view vs public preview) · **Reviews** (requests sent, received, publish, respond) · **Crew & employees** (basic) · **Applications** (employment) · **Sources** (basic campaign counts) · Settings (rate card, services, towns, users and roles, templates) · Audit log (owner only).
Later: Analytics, Marketing & partners, Recruitment pipeline, Contractors.

### 5.2 Data model (logical model; each table becomes a Firestore collection, joins are stored IDs, private fields go in server-only collections)

```
identity      users(id, auth_id, email, phone, mfa)   roles   user_roles(user_id, role, scope_org, scope_region)
              organizations(id, kind: company|subcontractor_firm|partner)   ← multi-org ready from day 1
crm           customers(id, org_id, name, email, phone, contact_pref, sms_consent_at, marketing_consent_at, source_id)
              properties(id, customer_id, address_private, town_id, geo_private, year_built, pre_1978 flag, units, occupancy)
              contacts_log(id, customer_id, channel, direction, body, at, staff_id)   ← communication history
estimating    estimate_requests(id, ref "EST-2026-0001", customer_id, property_id, project_types[], answers jsonb,
                                answers_schema_version, status, source_id, created_at)
              estimate_items(id, request_id, area_type, room/surface, dims, condition, coats, notes)
              ai_suggestions(id, request_id, photo_id, model, version, output jsonb, accepted_by, accepted_at)
              price_estimates(id, request_id, kind: preliminary|internal, rate_card_version, inputs jsonb, low, high, confidence)
              quotes(id, request_id, version, status, valid_until, terms_version, sent_at, accepted_option_id, signed_at, signature_ref)
              quote_options(id, quote_id, tier basic|standard|premium, line_items jsonb, price, deposit, warranty_months)
              rate_cards(id, version, effective_from, data jsonb, approved_by)   ← never edited in place
projects      projects(id, ref "PRJ-2026-0001", quote_id, customer_id, property_id, org_id, status, types[], contract_price,
                       final_price, deposit_paid, scheduled_start, actual_start, completed_at, warranty_until)
              project_assignments(project_id, crew_id, user_id, role, hours_planned, hours_actual)
              change_orders(id, project_id, description, price_delta, signed_at)
              materials_used(project_id, product, color, sheen, gallons, cost)   ← also feeds the touch-up record
              time_entries(project_id, user_id, date, hours, task)
              project_status_history(project_id, from, to, at, by)
media         photos(id, owner_type, owner_id, stage original|before|progress|after, storage_key_original, sha256,
                     taken_at, uploaded_by, exif_stripped_key, consent_public bool, consent_record_id, published bool)
              photo_renditions(photo_id, kind thumb|web|og, storage_key, width, height)   ← originals never overwritten
              consents(id, subject_customer_id, kind photo_public|review_public|sms|marketing, granted_at, text_version, revoked_at)
portfolio     public_projects(id, project_id, slug, title, description, town_id, public_point (town-level), published_at)
              towns(id, name, county, centroid, boundary)   ← map aggregation
reviews       review_requests(id, project_id, token_hash, sent_at, used_at)
              reviews(id, project_id, customer_id, ratings jsonb, text, crew_ids[], status pending|published|hidden, response)
workforce     employees(id, user_id, title, hire_date, status, skills[], hourly_cost_band)   ← HR-sensitive fields separate
              crews(id, name, lead_user_id)  crew_members   availability(user_id, date, hours)
              applications(id, kind employment|contractor, position, answers jsonb, status, stage, source_id)
marketing     campaigns(id, code, channel sticker|yard_sign|door_hanger|store|vehicle|referral|partner, cost, start, end)
              short_links(code, campaign_id, project_id?, referrer_user_id?, target)
              touches(id, short_link_code, at, visitor_hash, user_agent_class)   ← no raw IPs kept
audit         audit_log(id, at, actor_id, actor_role, action, entity, entity_id, before jsonb, after jsonb, ip_hash)  append-only
```

Key rules built into the model: **estimates and actual prices are different tables**, so market analytics never mixes them. The exact address and coordinates live only in `properties` (private); the public map reads only `public_projects.public_point` at **town level**. Every org-owned row carries `org_id` so subcontractor firms can be added later with row-level security instead of a rewrite. Rate cards and quotes are versioned and immutable once sent.

---

## 6. Contractor expansion (Phase 3–4 design; not built now)

1. **Recruit** through the separate `/careers` (people) and, later, `/partners/contractors` (businesses) funnels, each with its own QR source codes.
2. **Evaluate** in stages that are recorded separately and never merged into one "verified" badge:

| Check | Evidence | Who confirms | Badge text |
|---|---|---|---|
| Identity | Government ID checked in person or by a vetted ID provider | Staff | "Identity confirmed" |
| Business | Entity on the Secretary of the Commonwealth registry, EIN | Staff | (internal only) |
| Registration | HIC number checked on the state lookup; RRP firm licence | Staff, with expiry date | "MA HIC #…" |
| Insurance | COI naming the Company as certificate holder; GL + workers' comp; checked with the insurer | Staff, expiry tracked | "Insured (checked <date>)" |
| Experience | References called, past-job photos with addresses checked | Staff | "References checked" |
| Knowledge | Online test (prep, products, safety, lead-safe) | System | "Passed knowledge test", never "verified" |
| Skills | Practical assessment or a supervised paid trial job | Crew lead, scored rubric | "Skills assessed: interior / spray / cabinets" |
| Performance | Ratings and rework on our jobs, adjusted for job difficulty | System + review | "N jobs with us" |

3. **Match** (when legal review clears it): a hard filter (service area polygon or radius, service type, current insurance/registration, RRP licence for pre-1978, availability), then a scored rank (distance, skill match, quality score, fairness rotation, capacity). Offer to the **top 1–3**, never broadcast; time-limited acceptance; then the next in line.
4. **Customer protection in Option B:** our contract, our warranty, our portal; the sub signs our subcontract (scope, standards, insurance, indemnity, non-solicitation of our customers *where enforceable*, photo uploads required).

---

## 7. Massachusetts legal research

See `02_LEGAL_RESEARCH.md`. Summary of what blocks what:

| Before we launch… | Must resolve |
|---|---|
| Phase 1 website and estimates | HIC registration status, contract and deposit rules (c.142A), RRP firm licence for pre-1978 work, data security (93H / 201 CMR 17), TCPA consent for texts, privacy policy, photo consent |
| Hiring (Phase 1 applications) | Ban-the-box, CORI rules, salary-history ban, I-9, workers' comp, payroll, earned sick time, PFML, OSHA training |
| Subcontracting (Phase 4) | §148B classification, c.152 §18 sub insurance, subcontract template, insurer sign-off |
| Lead fees, memberships, marketplace | HIC and consumer-protection status of a referral service, disclosure duties, separate entity |
| Paint sales | Sales tax registration, supplier agreements, trademark permission, hazmat shipping |

---

## 8. Technical recommendations

### 8.1 Stack (DECIDED 2026-11-29: Firebase)

A **separate Firebase project** from Zelos (own billing, users and rules; nothing shared with the trading app).

| Piece | Choice | Notes | Approx. cost* |
|---|---|---|---|
| Web framework | **Next.js + TypeScript** | Server-rendered public pages for local SEO; one codebase for site, portal, admin and crew view | – |
| Hosting | **Firebase App Hosting** (runs Next.js with server rendering) | Preview per branch; CDN | Blaze pay-as-you-go, likely a few $/mo at first |
| Database | **Cloud Firestore** | One top-level collection per entity in §5.2; server-only collections for private data | low at our volume |
| Analytics | **Firestore → BigQuery export** extension | SQL for "price per room by town", acceptance rates, capacity history | free tier likely |
| Auth | **Firebase Auth**: email link for customers; email + **MFA** for staff (needs the Identity Platform upgrade); roles as **custom claims** set only by a Cloud Function | | free at our scale |
| Server logic | **Cloud Functions (TypeScript)** | Status changes, quotes, pricing engine, audit log, image processing, rate limits | low |
| File storage | **Cloud Storage** private paths (`originals/`, `renditions/`, `public/`) + object versioning + nightly copy of originals to a second bucket in another region | Originals never overwritten | ~$1–5/mo at first |
| Images | Storage-triggered function (sharp): thumbnails/web sizes, EXIF/GPS stripped on every public copy | | – |
| Map | **MapLibre GL** + free-tier vector tiles; the public map reads pre-aggregated town docs only | No addresses ever leave the server | $0–25/mo |
| Address autocomplete | Google Places via a server function, rate-limited | | low |
| Email / SMS | Resend or Postmark; Twilio SMS later (10DLC registration) | | ~$10–30/mo |
| Bot protection | **Firebase App Check** + Cloudflare Turnstile on the estimate form; per-phone/email limits | Zelos lacks App Check: add it here | free |
| Payments / e-sign | **Deferred** (owner 2026-11-29). Phase 1 quotes are accepted by click + typed name; deposits are collected offline as today | | – |
| AI photo notes | Claude API (vision) from a function, behind a feature flag, suggestions only | | cents per request |
| Monitoring | Cloud Logging + error reporting; uptime check | | free tier |
| Tests | Vitest, Playwright + axe, **Firestore/Storage rules tests on the emulator** (the Zelos pattern) | | – |
| Backups | Firestore scheduled daily backups + point-in-time recovery; Storage versioning + second-region copy; quarterly restore drill | | low |

*Prices are approximate, from my knowledge; check them before committing.

**Firebase-specific rules for this data:** private facts (exact address, phone, email, internal notes, prices before sending) live in **server-only collections** that the browser can never read directly; customers, crews and later contractors get exactly the fields they're allowed through Cloud Functions or narrowly scoped rules (`request.auth.uid` matches the record, or the crew claim matches the assignment). The audit log is written only by functions. "Row-level security" in §8.2 means these Firestore/Storage rules + custom claims, each with emulator tests.

### 8.2 Security architecture

- **Deny by default.** Row-level security on every table; customers see only rows linked to their `customer_id`; crews see only projects they're assigned to, and only the address within a set window around the job date; contractors (later) see only offered/assigned jobs, with contact details hidden until they accept.
- **Server-authoritative:** prices, statuses, consents, roles and review eligibility are only written by server code (the Zelos principle).
- **Roles:** public, customer, crew_member, crew_lead, estimator, admin, owner, applicant, (later) contractor_user, contractor_admin, regional_admin. Scoped by `org_id` and region.
- **Uploads:** signed, single-use upload URLs; size and type checks on the server (magic bytes, not just extension); re-encode images; no SVG or HTML; quarantine bucket until checked.
- **Location privacy:** exact address never sent to public pages, map tiles or image metadata; public points snap to the town centroid with clustering; small towns with only one project can be grouped with neighbours ("k-anonymity of 3", a DECISION).
- **Audit log:** append-only table written by database triggers for quote send/accept, price changes, status changes, role changes, exports, photo publication, consent changes and deletions.
- **Secrets:** environment variables in the host only; CI secret scan (reuse the Zelos check); dependency updates with Dependabot.
- **Headers:** strict CSP, HSTS, frame-ancestors none, Referrer-Policy (Zelos currently has no CSP, so this is an improvement).
- **Backups and recovery:** daily DB backups + point-in-time recovery; nightly off-site copy of photo originals; a quarterly restore drill written up in a runbook.
- **Retention (DECISION, with counsel):** e.g. declined leads anonymized after 3 years; projects and contracts kept 7+ years; applicant files per employment law; photos kept for the warranty period + 1 year unless consent to publish.
- **WISP:** a written information security program (a Massachusetts requirement) written alongside Milestone 1.

---

## 9. Phase 1 roadmap (milestones)

Each milestone ends with: a demo on a preview link, tests passing in CI, the docs updated, and the owner's approval.

| # | Milestone | Deliverables | Tests / acceptance |
|---|---|---|---|
| **M0** | Decisions & content (1–2 wks, mostly owner) | Brand name/logo/domain; stack approved; HIC/RRP/insurance status confirmed; photo inventory; 10–20 past jobs with prices; towns served list | Signed-off decisions log |
| **M1** | Foundation | Repo, CI, preview deploys, DB schema v1 + migrations, auth (magic link + staff MFA), roles and RLS, audit log, design tokens, WISP draft | RLS tests: a customer cannot read another customer's request; a crew member cannot read unassigned projects; anonymous users read nothing private |
| **M2** | Design system & public shell | Typography, colour, components, header/footer, Home, Services (9 pages), About, Process, Contact, legal pages, the brand intro and roller loader | Lighthouse ≥ 90 on mobile; axe no serious issues; no horizontal overflow from 320 to 1440 px; reduced-motion respected |
| **M3** | Estimate request | 5-step dynamic questionnaire, photo upload (camera, resumable), drafts, confirmation email/SMS, `/r/` source capture, Turnstile + rate limits | Playwright on iPhone/Android emulation; 30 photos upload on throttled 3G; rejected file types; branches show the right questions; source code survives the funnel |
| **M4** | Admin: leads, customers, quotes | Lead board, request detail with photos, notes, communication log, quote builder with Basic/Standard/Premium, quote PDF + portal page, accept by click + typed name (online deposits deferred; deposit amount shown on the quote and collected offline), required contract terms | Quote versioning is immutable once sent; the quoted deposit can't exceed the configured legal cap; audit entries for every send/accept |
| **M5** | Projects, crews & capacity (basic) | Project records, status workflow, crew assignment, calendar, capacity view (booked crew-days vs available), `/crew` mobile photo upload, materials used | Can't schedule a crew over capacity without an override note; crew sees only its jobs |
| **M6** | Photos, portfolio & reviews | Rendition pipeline, consent capture, publish workflow, `/work` with filters, project pages, before/after slider, review request link (one per project, token), review moderation | Originals are byte-identical after processing; public images have no EXIF GPS; a review needs a completed project + a valid token; one review per project |
| **M7** | Project map & town pages | MapLibre map, clustering, filters, popups with photo → project page, `/areas/:town` pages with counts | No public response contains an address or exact coordinate (automated test); map loads under 2 s on mobile |
| **M8** | Careers & sources | Employment application (no criminal-history question; no salary history), applicant list and stages, campaign/short-link admin with basic counts | Applicant data visible to admin/owner only; application doesn't ask prohibited questions (checklist test) |
| **M9** | Pricing engine v1 (internal) | Rate card admin, engine, back-test report against past jobs, internal preliminary range shown on each lead | Back-test error reported; the engine is never shown to customers in Phase 1 |
| **M10** | Launch hardening | Security review, backup restore drill, monitoring, privacy policy and terms (counsel-reviewed), Google Business Profile link, sitemap, schema.org markup, analytics (privacy-friendly) | Release gate: no open critical/high security issue |

Rough size: 10–14 weeks of focused part-time development, depending mostly on M0 content.

---

## 10. Business opportunities (realistic → speculative)

**Realistic, near term**
1. **Recurring property-management work** (apartment turnovers, common areas): predictable revenue, fills slow weeks. Needs fast response and per-unit pricing.
2. **Touch-up & maintenance plans**: an annual exterior check / touch-up subscription for past customers (the paint-can sticker feeds this).
3. **Realtor pre-listing packages**: fixed-price "listing refresh" within 7–10 days; repeat referrals from agents.
4. **Cabinet refinishing as a premium line**: high margin per crew-day, photogenic, can partly be done off-site in a shop in winter.
5. **Winter interior and commercial push** to smooth seasonality (exterior stops around November in MA).

**Plausible, mid term**
6. **Managed subcontractor network (Option B)**: margin on overflow without hiring, after legal review.
7. **Training program** for new painters (paid trainee employees). This builds our own pipeline; possibly a paid course later.
8. **Material packages / paint coordination**: only through a supplier agreement (see the legal doc §9); likely small money, but good for customer convenience.

**Speculative, long term**
9. **Lead referral to other firms** (Option A) under a separate brand.
10. **Software for other painting companies** (estimating + photo questionnaire + portfolio map). Only after it runs our business well for 12+ months.
11. **Market-data reports** (demand by town, seasonal pricing): aggregated and anonymized; of interest to suppliers and investors; requires a large, clean dataset first.

---

## 11. Outstanding questions for the owner

1. Company name, logo, domain? Any existing website, Google Business Profile, or reviews to import?
2. Are the three of you all employees (W-2)? Who holds HIC / RRP / insurance today, and with what numbers?
3. Towns served now, and the realistic radius?
4. Which services do you actually offer today (e.g. commercial, decks, drywall)?
5. How many past projects have photos? Any before/after pairs? Do you have customer permission to publish them?
6. Typical job sizes and prices; can you share 10–20 past jobs with hours?
7. Do you want customers to pay deposits online in Phase 1?
8. Stack: Next.js + Supabase (recommended) or stay on Firebase like Zelos?
9. Should this live in its **own repository**? (Strongly recommended: it is a different product from Zelos. These docs sit on a branch of the Zelos repo for now only because that's where this session runs.)
10. The site you named, objectivetrading.info, doesn't match this repository's domain (agentictrading.info), and I couldn't reach either from here. Which is the reference, and can you send screenshots or a screen recording of the intro you like?

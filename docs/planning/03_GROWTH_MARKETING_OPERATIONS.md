# Growth, Marketing, Recruitment & Operations (v0.1)

All costs are rough planning estimates for Massachusetts in 2026, from my own knowledge: get real quotes.
**Golden rule: capacity first.** No campaign launches unless the capacity view (§8) shows room for the work it should produce.

---

## 1. Attribution backbone (built once, used by every idea)

```
Physical item (sticker, sign, card, NFC tag)
  → prints a short URL + QR:  co.com/r/PC7Q2   (PC = paint can, 7Q2 = unique code)
  → /r/:code  (server) logs a "touch": code, time, device type (no raw IP), then redirects to
     /estimate?src=PC7Q2  or /careers?src=…   and stores src in a first-party cookie for 90 days
  → estimate request / application saves source_id
  → quote → accepted → project.revenue           ⇒ cost per lead, per job, revenue per campaign
```

- **Code types:** campaign (all yard signs in spring 2026), placement (the sign at 12 Elm St), project (the paint can from PRJ-2026-0042), person (referral card for painter Alex).
- **Vanity backup:** each campaign also has a phone-friendly word ("co.com/paint") and a dedicated phone number line or extension where it's worth it, for people who don't scan.
- **Honest limits:** QR scans are counted reliably; "saw the truck, then googled us" isn't. The form question "How did you hear about us?" fills that gap. Compare both.

## 2. Twenty customer marketing ideas

Ranked roughly by value for a 3-person crew (cost in $, volume and conversion as L/M/H, ease and scalability 1–5).

| # | Idea | How it actually works | Cost | Volume | Conv. | Ease | Scale | Tracking |
|---|---|---|---|---|---|---|---|---|
| 1 | **Paint-can touch-up labels** | Label on every can left behind: colour, sheen, room, date + QR "Need another room?" (see §4) | $0.15–0.60/label | L→M over years | **H** (past customers) | 5 | 5 | project code per can |
| 2 | **Job-site yard signs** | With the customer's permission, during the job and 7 days after: "Painting by ___ · Scan to see this project" | $12–25 each | M | M | 5 | 4 | code per sign |
| 3 | **"Neighbour" door hangers** | 20–40 hangers on the street around each active job: "We're painting #14 this week; see the before/after". Respect local bylaws and no-solicitation signs | $0.20–0.40 each | M | M–H | 4 | 4 | code per job street |
| 4 | **Google Business Profile + town pages** | Weekly photo posts of finished jobs (town-level), reviews linked to projects, one `/areas/:town` page per town | time only | **H** | H | 4 | 5 | UTM on the GBP link |
| 5 | **Realtor "listing refresh" package** | Fixed-price package, 7–10 day turnaround, before/after photos the agent can use in the listing | sales time | M | H | 3 | 4 | code per agent |
| 6 | **Property-manager turnover program** | Per-unit price sheet for turnovers, 48-hour response, one invoice per month | sales time | M (recurring) | M | 3 | 5 | partner record |
| 7 | **Paint-store counter cards** (with the owner's permission) | Card stand: "Want it done for you? Photo estimate from your phone." Code per store | $30–60 per stand | M | M | 3 (needs approval) | 4 | code per store |
| 8 | **Truck/van graphics** | Partial wrap or magnets with a short URL + QR on the back doors (scannable in traffic) | $300 (magnets) – $2,500 (wrap) | M | L–M | 4 | 3 | vehicle code |
| 9 | **Moving-season mailer to new homeowners** | Recent sales from public deed records, letter in the first 60 days: "New home? Paint before the furniture arrives." | $0.70–1.20 each | M | M | 3 | 4 | code per batch |
| 10 | **Flooring/cabinet/kitchen installer swap** | Remodelers refer painting; we refer flooring. Shared calendar so painting goes before the floors | $0 | M | H | 3 | 4 | code per partner |
| 11 | **Home inspector "punch list" card** | Inspectors hand a card for peeling exterior/trim findings: "Get a photo estimate for items in your report" | $50 cards | L–M | M | 3 | 3 | code per inspector |
| 12 | **Before/after short videos** | 15-second time-lapse per job for Instagram/TikTok/Facebook/YouTube Shorts; the town in the caption | phone + time | M | L–M | 4 | 4 | link-in-bio code |
| 13 | **Customer referral card** | 2 cards left with each customer: "Your neighbour gets $50 off; you get $50." Not tied to reviews | $50–100 per paid referral | M | **H** | 5 | 5 | person code |
| 14 | **Winter interior special** | Dec–Mar off-peak pricing aimed at past customers and the new-homeowner list | margin cost | M | M | 5 | 3 | campaign code |
| 15 | **HOA / condo association bids** | Common-area and exterior cycles every 5–8 years; get on the bid list of management companies | time | L (large jobs) | M | 2 | 4 | partner record |
| 16 | **Nextdoor / local Facebook groups** | Helpful posts with real project photos; claim the business page; no spam | time | M | M | 4 | 3 | code per group |
| 17 | **Staging company partnership** | Stagers need quick neutral repaints before listing photos | $0 | L–M | H | 3 | 3 | partner code |
| 18 | **"Colour consult" mini-event at a paint store** | One Saturday morning with store approval: bring a photo and get free colour advice + a photo estimate | $100–200 | L | M | 2 | 2 | event code |
| 19 | **Rental-owner landlord meetups** | Sponsor or present at a local landlord association: turnover painting, lead-safe compliance explained | $100–300 | L | M | 3 | 3 | event code |
| 20 | **Holiday deadline campaign** | "Painted before Thanksgiving" booking window (Sept–Oct), shown only when capacity exists | $0–200 | M | M | 5 | 3 | campaign code |

Not recommended now: broad paid social without a strong portfolio, lead-buying services (low quality and they compete on price), and stickers on property you don't control (illegal and damages the brand).

## 3. Ten ways to recruit painters

| # | Method | Implementation | Cost |
|---|---|---|---|
| 1 | **Paint-store "Looking for painting work?" card** | A separate QR on the same counter stand (with approval): `/careers?src=…` | in #7 above |
| 2 | **Employee referral bonus** | e.g. $300 after 90 days of employment, paid through payroll | $300/hire |
| 3 | **Vocational school pipeline** | Contact MA Chapter 74 vocational-technical high schools with painting or construction programs; offer summer jobs for 18+ graduates and job-site visits | time |
| 4 | **"Learn to paint, get paid" trainee track** | Paid entry-level role with a clear 90-day skill ladder (see §6) | wage |
| 5 | **Job-site recruiting sign** | Small "We're hiring painters" rider under the yard sign | $5/sign |
| 6 | **Indeed / Craigslist / Facebook Jobs with real photos** | Honest pay ranges, crew photos, a 3-minute mobile application | $0–150/mo |
| 7 | **Veterans and re-entry programs** | MassHire career centers, veteran employment programs; fair-chance hiring done lawfully | time |
| 8 | **Painting-skills Saturday** | Paid half-day practical try-out at a training wall in a shop or garage (applicants as paid employees for the day) | wages + materials |
| 9 | **Supplier rep network** | Paint reps know which painters are looking; ask them for introductions | time |
| 10 | **Local trade groups** | Painting contractor associations / PDCA chapter; meet independent painters looking to subcontract (for Phase 4) | membership fee |

## 4. Paint-can label concept

**Layout (about 3.5" × 2", fits gallons; a 2" × 1.25" version for quarts; a 4" × 3" version for 5-gallon buckets):**

```
┌─────────────────────────────────────────────────┐
│ [LOGO]  TOUCH-UP RECORD              ▓▓▓▓▓▓▓▓▓  │
│ Colour: SW 7008 Alabaster            ▓ QR    ▓  │
│ Sheen:  Eggshell   Room: Living rm   ▓ code  ▓  │
│ Date:   06/2026    Job: PRJ-0042     ▓▓▓▓▓▓▓▓▓  │
│ ─────────────────────────────────────────────── │
│ Love the new look? Next room → co.com/r/PC7Q2   │
│ (978) 555-0100 · MA HIC #______                 │
└─────────────────────────────────────────────────┘
```

- Framed as a **useful record** (colour, sheen, room) so the customer keeps the can and the label. The ad is second.
- Placed on the **lid or the back**, never over the manufacturer's label, safety warnings or VOC information.
- Material: BOPP or vinyl with permanent adhesive and laminate, waterproof and solvent-resistant (water-based paints mostly; check oil-based compatibility). Pre-printed design + a thermal-transfer printer (e.g. a Zebra/Brother desktop model, about $250–450) prints the job details and a unique QR per can on site or in the office.
- **QR:** at least 2 cm (0.8"), error correction level M or Q, high contrast, a quiet zone around it, tested on 5 phones after 3 months in a garage.
- **Scan → `/r/PC7Q2`** → a page: "Your PRJ-0042 colours" (no address, no personal data) + "Get another estimate" (pre-fills the source and the original project) + "Order matching touch-up paint" (later, if supplier agreement).
- **Referral option:** the code can carry the original project and crew, so a neighbour who scans it is credited to that crew (§7).
- **Metrics:** labels printed per month → scans → requests → jobs → revenue; median time from job to repeat scan (expected: years, so track cohorts).

## 5. QR and NFC strategy

- **QR everywhere, NFC where people touch things:** NFC suits counter stands, business cards and the paint-can label for premium jobs. NTAG213/215 stickers cost about $0.20–0.60 each, written with a free phone app, containing the same `/r/:code` URL. Lock the tags after writing so nobody can rewrite them.
- **Dynamic, our own redirect:** never print a third-party QR-service URL (if the subscription lapses, every sticker dies). Our `/r/` route lets us change destinations forever.
- **Each physical placement gets its own code**, created in the admin before printing; the admin can export print-ready SVG/PDF QR batches.
- **Phase 1:** `/r/` route, campaign table and counts. **Phase 2:** campaign dashboard (scans → requests → jobs → revenue, cost per job), placement map, NFC.

## 6. Recurring-work partners and outreach

| Segment | Why they need painting | Value we bring | Approach | Arrangement | Referral pay OK? |
|---|---|---|---|---|---|
| **Property managers / apartment complexes** | Unit turnovers, common areas, every move-out | Per-unit price sheet, 48-hour turnaround, lead-safe compliance, one monthly invoice | Visit the leasing office with a one-page price sheet + insurance certificate; offer one trial unit | Master service agreement + unit price list | Pay the owner (volume pricing), not the staff |
| **Hotels / motels** | Room refreshes, corridors, at night or room-by-room | Work around occupancy, low-odour products, fast | Contact the GM or the director of engineering; offer a pilot of 5 rooms | Annual maintenance contract | No |
| **Commercial property managers** | Tenant fit-outs, lobbies, stairwells | Night/weekend work, certificates of insurance | Get on the approved-vendor list | Vendor agreement | No |
| **Realtors** | Pre-listing, post-inspection, buyers before move-in | Speed, fixed package price, before/after photos | Present at an office sales meeting with a price sheet | Package pricing; code per agent | Get legal advice (doc 02 §7) |
| **General contractors / remodelers / builders** | Painting is the last trade and often the bottleneck | Reliable scheduling, punch-list support | Meet at supply houses; one job together | Subcontract to them (we're the sub) | Usually not needed |
| **Flooring, kitchen & bath, drywall** | Customers ask them "do you know a painter?" | Two-way referrals, sequencing | Coffee meeting, swap cards | Informal swap | Customer discounts are simpler than cash |
| **Restoration / insurance restoration** | Water/fire repairs end with painting | Insurance-style documentation (photos, line items) | Contact the operations manager | Subcontract | No |
| **Home inspectors** | Reports list peeling paint, trim rot | A clear next step for their client | Card with QR "for items in your report" | Informational | Inspectors' ethics rules may forbid it: check |
| **Stagers, movers** | Quick neutral repaints, move-in timing | Speed | Swap | Informal | Customer discount |

**Separate strategies:** *residential* = trust and proof (reviews, portfolio, map). *Commercial* = documentation (insurance, safety, schedule reliability, references). *Recurring property management* = speed and price predictability; design a "unit turnover" quote type with a per-unit price list (Phase 2).

## 7. Painter reputation and incentives

- **Profiles (Phase 2, opt-in):** first name + last initial, photo only with consent, specialties, *verified* items only (see the foundation plan §6), number of projects with us. No personal contact details, pay or HR data in public.
- **Project reviews:** one token per completed project; ratings for quality, professionalism, cleanliness, communication, timeliness and overall; "Who worked on your project?" is pre-filled from the assignments (the customer confirms). Reviews are locked after submission; edits only by the customer through a new token, with history kept; employees can't create or edit reviews; flags for duplicate devices/emails.
- **Internal performance (not public):** projects, average ratings *weighted by job difficulty* (job size, prep level, type), rework rate, callbacks, on-time completion, referrals generated. Show crew-level and individual side by side, shown as trends over at least 10 jobs, never a simple leaderboard.
- **Incentives (cash through payroll as wages, with a written policy):** a referral bonus when a customer referred by the painter's card books (attribution via the person code), a quarterly quality bonus based on low rework + strong ratings (not on review count, so nobody pushes customers for reviews), paid training and certifications (RRP, OSHA-10), and a clear path: trainee → painter → lead painter → crew leader → estimator.

## 8. Workforce capacity and forecasting

**Core unit: crew-days.**

```
available_crew_days(week) = Σ painters × working days − time off − weather risk (exterior)
booked_crew_days(week)    = Σ scheduled projects' estimated labor hours ÷ (hours per day × crew size)
pipeline_crew_days        = Σ (open quotes' labor hours × acceptance probability by stage)
backlog_weeks             = booked future crew-days ÷ weekly available crew-days
```

**Dashboard (Phase 1 basic, Phase 2 forecast):** a 12-week bar chart of booked vs available, the pipeline on top, and a backlog number ("4.5 weeks booked").

**Automatic guidance (shown to the owner; never auto-promises a date):**

| Backlog | Suggested action |
|---|---|
| < 2 weeks | Turn on campaigns; offer earlier starts; follow up on open quotes |
| 2–6 weeks | Normal; quote with "earliest start" from the calendar |
| 6–10 weeks | Pause paid campaigns; raise prices on low-margin job types; start recruiting |
| > 10 weeks for 6+ weeks running | Hire (or, after legal review, bring on an approved sub firm) |

**When to add capacity (starting rules, to calibrate with real data):** hire another painter when backlog has been above 6 weeks for 6 weeks *and* the pipeline acceptance rate is stable; form a second crew when there's a proven lead painter and backlog over 8 weeks with 2 trainees; expand into a new area when at least 15% of requests come from outside the core area and they convert at least as well as core leads.

**Recruitment pipeline (Phase 1 basic → Phase 2 full):** the 11 stages you listed, with time in stage, conversion per stage, source, and a hiring-cost total per hire.

**Training (Phase 3):** a skills ladder with checklists signed off by the crew lead (prep, patching, cutting, rolling, spraying, products, safety, cleanup, customer conduct). OSHA-10 and RRP renovator certification for anyone working pre-1978 homes. Short videos filmed on real jobs.

## 9. Paint sales and supplier partnerships: feasibility

| Model | Revenue | Legal / operational load | Verdict |
|---|---|---|---|
| A. Referral to a store | Small (perhaps a discount program or a contractor account rebate) | Low; written agreement with the store owner | **Do first.** Mostly helps through better contractor pricing and partnership goodwill |
| B. Order coordination (we place orders for customers) | Small fee or margin | Medium; sales-tax treatment depends on who sells (doc 02 §8) | Maybe, as a convenience for touch-up reorders |
| C. Affiliate links | Very small; major paint brands sell mostly through stores, so affiliate programs may be limited | Low; FTC disclosure | Low priority |
| D. Resale of paint | Margin 10–30% on modest volume | **High**: vendor registration, sales tax, inventory, storage, flammables, product liability, brand permission | Not now |
| E. Material packages (DIY kits) | Small to moderate | Same as D, plus support questions | Speculative |

**Can we act as a middleman without inventory?** Possibly, as the supplier's authorized agent or a facilitator, but the sales-tax and agreement structure decide it. That's a question for the CPA and the attorney. **Economics check before anything else:** the realistic upside is probably a few thousand dollars a year at our size, while contractor pricing and fast supply from a good store relationship save more. Recommendation: pursue **partnerships for pricing and customer referrals**, and drop resale until the company is much larger.

**Paint-store partnership proposal (outline):** (1) we buy all our paint at their store (state our volume), (2) we bring them homeowner customers who reorder touch-up paint by colour code, (3) a counter stand for their DIY customers who'd rather have it done, approved by the store owner, using only our brand unless they give written permission for theirs, (4) quarterly results report (scans, jobs, gallons bought), (5) a 90-day trial, ended at any time. Approach the **store owner or manager** (and the manufacturer rep for corporate stores), never the counter staff alone.

## 10. Marketing and growth dashboard (Phase 2+)

Sections: Marketing (traffic, requests, scans/NFC visits, sources, spend, cost per lead/job, revenue by channel) · Partners (contacts, outreach log, meetings, status, referrals, revenue) · Recruitment (applications by source, stage funnel, time to hire, cost) · Capacity (crews, backlog, forecast labor demand, open positions, projects needing capacity). One page with four tabs, all sharing the same source and capacity tables.

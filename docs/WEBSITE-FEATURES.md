# Paragon Painting website: what it does (December 2026)

A plain list of the website's features, checked against the code on 16 Dec 2026. Each one is marked:

- **Works**: built, tested and live.
- **Needs setup**: built, but waits on something only the owner can do (usually a password or a
  price). The step is given.
- **Partly built** or **Not built**: what's missing.

The website is at https://paragon-website--paragon-611c8.us-east4.hosted.app. It is hidden from Google
until there's a domain name.

---

## The two things to set up first

1. **The email password.** Go to Dashboard → Settings → Email notifications, and enter the Yahoo
   mailbox and its *app password* (not the normal password). Until then, the website can't send any
   email: no new-lead emails to you, no confirmation emails to customers, no sign-in codes, no photo
   reminders and no invitation emails. Everything is still saved on the dashboard.
2. **Prices for fences and commercial jobs.** Go to Dashboard → Settings → Pricing. These rates are
   0 for now, so those estimates say "priced after a visit". The same goes for crown molding,
   wainscoting, windows and railings. Fill in your real rates and the website prices them right away.
   (The website never makes up prices.)

---

## A. The public website

| Feature | Status | Notes |
|---|---|---|
| Home page | Works | Photo, the services, 3 before/after sliders of real jobs, the color tool, the service-area map. |
| Service pages (10) | Works | Interior, exterior, cabinets, trim & doors, ceilings, deck & fence staining, power washing, etc. Pictures marked "Example" are not Paragon jobs. |
| Commercial painting page | Partly built | There's no separate commercial page yet. Commercial work is a choice in the estimate. |
| Our Work (portfolio) | Works | Real jobs with before/after sliders and filters. Edited in Dashboard → Projects & map. |
| Areas served | Works | Map, plus a page for each town. |
| About, Contact | Works | Public contact is only (774) 452-5245 and paragonpainting@yahoo.com. |
| Careers | Partly built | The application form shows "sent", but **doesn't send anything yet**. |
| Customer reviews | Not built | No reviews section, and no request for a review after a job. |

## B. The estimate system (rebuilt 16 Dec 2026)

| Feature | Status | Notes |
|---|---|---|
| Step-by-step estimate | Works | Project type → Photos → Project details → Contact → Your estimate!, with a progress bar and %. Questions come one at a time, with picture choices. A single-choice answer moves on by itself. |
| Six project types | Works | Interior, Exterior, Cabinets, Trim & doors, Commercial, Something else (fence). Each has its own questions, and people can pick more than one type. |
| "Your project" notes | Works | A notepad beside the questions (or a fold-out on phones) fills in as they answer. Tapping a line goes back to that question. Answers are saved on the phone, so a reload doesn't lose them. |
| Photos | Works | Up to 30 photos, 25 MB each, kept private. |
| "Remind me later" (photos) | Works, needs setup | People can skip photos and choose text or email reminders. Text needs their explicit consent, which is recorded. The lead shows "Photos requested — awaiting customer". **Reminders go by email**; texting needs an SMS service (below). Customers can add photos later from a private link, or stop the reminders. Settings → Photo reminders sets how often and how many (2 days, 3 at most by default). |
| Contact details | Works | First and last name, phone, email, address and town. The optional extras (best way to reach them, how they heard about you, text consent) are folded away. |
| Instant price range | Works | Worked out on the server from your pricing rules (Settings → Pricing). The customer first confirms they understand it's an estimate, then the range counts up, followed by the scheduling wait and what happens next. |
| "More accurate estimate" / "In-person inspection" | Works | Buttons after the estimate. You get an email (once email is set up) and the lead is flagged. |
| Email to you about each lead | Needs setup | Needs the email password. |
| Confirmation email to the customer | Needs setup | Reference number, price range, next steps and the photo link. Needs the email password. |
| Text messages | Not built | Needs an SMS provider (see "Costs and accounts" below). Consent is already recorded. |
| Test mode | Works | When signed in to the dashboard, the estimate page shows a **Test mode** switch. With it on, contact details are filled in ("Skip to the estimate"), photos are optional, nothing becomes a real lead, nothing is emailed or texted, and the result shows the price breakdown plus the emails a real request would send. Tests are listed in Dashboard → Estimates. |
| Accuracy tracking | Works | On each lead, record your real quote and the accepted price. Estimates → Accuracy shows how close the website's ranges are. |
| Wait time ("about 4–6 weeks") | Works | From "How busy are we?" on Today. A red reminder appears when it's not set or is over 14 days old, and it's hidden from customers after 30 days. |
| Changing an estimate after it's sent | Partly built | Staff record their own quote and status on the lead. The customer's answers can't be edited afterwards. |

## C. Color tool ("See it in a new color")

| Feature | Status | Notes |
|---|---|---|
| Pick colors per part, get an AI-made picture | Works | House (siding, trim, shutters, doors, garage door, railings…), deck or porch, room. Sherwin-Williams colors only. About 4 cents a picture, billed to Google Cloud. |
| Sign-in by emailed 6-digit code | Needs setup | Needs the email password. Owners and staff signed into the dashboard skip it and have no limits. |
| Limits and costs | Works | Settings → Color tool sets free pictures per person, daily and monthly caps, and shows this month's cost. |
| Pop-up after a picture → estimate | Works | Opens the estimate with the colors filled in. |
| Tapping areas of the photo to recolor | Not built | Replaced by "pick the colors, AI paints the photo" (16 Dec 2026). The AI leaves the roof, ground, plants and sky alone. |

## D. Customer portal (`/portal`)

| Feature | Status | Notes |
|---|---|---|
| Sign-in with a 6-digit code, no password | Needs setup | Needs the email password. A code never opens the dashboard. |
| Their jobs, status, schedule | Works | Start and estimated finish dates. |
| Their quote | Works | Shown once you share it on the job. |
| Updates and messages | Works | Updates you post; two-way messages. |
| Before/after pictures, crew names, progress bar | Not built | |
| Delay or extra-cost notices | Partly built | Post them as an update. There's no special alert yet. |
| Reviews after the job | Not built | |

## E. Staff dashboard (Staff role)

| Feature | Status | Notes |
|---|---|---|
| Today | Works | Today's jobs, checklists, special requests. |
| Jobs and job details | Works | All jobs: checklists, photos, updates. No prices or internal notes. |
| Calendar | Works | |
| Before & After pictures | Works | Big buttons for before and after pictures, straight from the phone. |
| Phone app | Works | "Add to Home Screen" installs it as Paragon Staff. |

## F. Owner dashboard (Owner role)

| Feature | Status | Notes |
|---|---|---|
| Everything staff have, plus: | | |
| Leads | Works | New requests, photos, status, your quote, "Awaiting photos" flag. |
| Estimates → Accuracy, Test estimates | Works | |
| How busy are we? | Works | With reminders. |
| Pricing settings | Works | Every rate is editable. New estimates use it right away. |
| Invite someone (Owner or Staff) | Works | Settings → Invite someone. They open a link and choose a password. See `GUIDE-DAD-AND-BROTHER.md`. |
| View as Owner / Staff / Customer | Works | For checking what each person sees. |
| Checklist templates, Projects & map | Works | |
| Revenue and business reports | Not built | The data is there (quotes, accepted prices), but there's no report page yet. |
| Where leads come from | Partly built | Each lead records "how did you hear about us" and QR codes (`?src=`). There's no summary page. |

## G. Growing the business (ideas, not built)

These come from the planning documents (`docs/planning/`). None of them is on the website:

- Outreach to realtors, general contractors, apartment complexes and hotels; commercial property
  leads.
- Hiring: online applications (the form needs connecting) and skills questions.
- Research on painting demand in Massachusetts (`docs/planning/03_GROWTH_MARKETING_OPERATIONS.md`).
- **Lead marketplace** (other contractors pay for leads you can't take): kept separate from the
  customer estimate system. It would need customer consent to share their details, and legal review
  first (`docs/planning/02_LEGAL_RESEARCH.md`).

## H. Other ideas on the list

- Custom touch-up paint cans for finished jobs, labelled with the colors used.
- Saving each job's colors and paint (brand, color code, finish) for touch-ups and repeat work.
- A before-and-after archive. (Job photos are kept; the portfolio is the public part.)
- Customer referrals, repeat-customer reminders and automatic follow-ups.

---

## Costs and accounts this would need

| For | What | Cost |
|---|---|---|
| Text messages (reminders, updates) | An SMS provider such as Twilio, plus US carrier registration ("10DLC") for business texting. Registration takes 1–3 weeks. | Roughly: $1–2 a month for the number, 1–2¢ a text, a one-time registration of about $20–50 and a small monthly registration fee. These are approximate, so check the provider's current prices. **Not started:** your OK is needed first. |
| Email | Your Yahoo mailbox and an app password | Free |
| AI pictures | Google Cloud (already on) | About 4¢ a picture, with your monthly cap |
| Domain name | Not chosen yet | About $15–25 a year |

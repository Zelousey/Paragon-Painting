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

1. **Email: done.** The website sends from the mailbox saved in Settings → Email notifications. It works:
   the sign-in codes arrive. Customer emails say "Paragon Painting", and their replies go to
   paragonpainting@yahoo.com. **Note:** the sending address is the mailbox you saved there (a Gmail),
   so customers can see it. To keep it private, save the Yahoo mailbox and its app password there instead.
2. **Prices.** Fence and commercial rates are filled in with Central Mass starting prices (Settings →
   Pricing → Fences, Commercial): fences $5–10 a foot by finish (one side, up to 6 ft); commercial $2.50
   a sq ft inside, $2 outside. Adjust them to your real prices. Crown molding, wainscoting, windows and
   railings are still 0 ("priced after a visit") until you set them.

---

## A. The public website

| Feature | Status | Notes |
|---|---|---|
| Home page | Works | Photo, the services, 3 before/after sliders of real jobs, the color tool, the service-area map. |
| Service pages (10) | Works | Interior, exterior, cabinets, trim & doors, ceilings, deck & fence staining, power washing, etc. Pictures marked "Example" are not Paragon jobs. |
| Commercial painting page | Partly built | There's no separate commercial page yet. Commercial work is a choice in the estimate (priced per sq ft). |
| Our Work (portfolio) | Works | Real jobs with before/after sliders and filters. Edited in Dashboard → Projects & map. |
| Areas served | Works | Map with the Massachusetts service area shaded (stops at the CT line), towns grouped by distance, a page for each town. |
| About, Contact | Works | Public contact is only (774) 452-5245 and paragonpainting@yahoo.com. |
| Careers | Partly built | The application form shows "sent", but **doesn't send anything yet**. |
| Customer reviews | Not built | No reviews section, and no request for a review after a job. |

## B. The estimate system (rebuilt 16 Dec 2026)

| Feature | Status | Notes |
|---|---|---|
| Step-by-step estimate | Works | Project type → Photos → Project details → Contact → Your estimate!, with a progress bar and %. Questions come one at a time, with picture choices. A single-choice answer moves on by itself. |
| Seven project types | Works | Interior, Exterior, Cabinets, Trim & doors, Wallpaper removal, Commercial, Something else (fence). Each has its own questions, and people can pick more than one type. |
| Wallpaper | Works | Interior asks "Is there wallpaper?", then "Remove it or paint over it?" and how many rooms. Removal is also its own service. $300 / $450 / $650 a room (Settings → Pricing). Several layers or plaster walls are confirmed on site. |
| Priority scheduling | Works | Optional (Settings → Priority): turn it on or off, set the extra %, hide it when you're fully booked, and write the note customers see. When it's off the question isn't asked and the server won't charge it. |
| "Your project" notes | Works | A notepad beside the questions (or a fold-out on phones) fills in as they answer. Tapping a line goes back to that question. Answers are saved on the phone, so a reload doesn't lose them. |
| Photos | Works | Up to 30 photos, 25 MB each, kept private. |
| "Remind me later" (photos) | Works | People can skip photos. They get an email with a private link to add them, then a reminder every few days (Settings → Photo reminders: every 2 days, 3 at most, by default), sent when an owner opens Today. The lead shows "Photos requested — awaiting customer" until photos arrive. They can stop the reminders. |
| Contact details | Works | First and last name, phone, email, address and town. The optional extras (best way to reach them, how they heard about you, text consent) are folded away. |
| Save estimate as image | Works | A branded picture of the estimate with a large "not a quote" box and your phone and email. |
| Product recommendations | Works | "What we'd recommend" on the result (and in your email), e.g. solid stain for a weathered fence. |
| Color pop-up | Works | After an estimate that mentions a new color: take a photo and try colors on it. |
| Instant price range | Works | Worked out on the server from your pricing rules (Settings → Pricing). The customer first confirms they understand it's an estimate, then the range counts up, followed by the scheduling wait and what happens next. |
| "More accurate estimate" / "In-person inspection" | Works | Buttons after the estimate. You get an email (once email is set up) and the lead is flagged. |
| Email to you about each lead | Needs setup | Needs the email password. |
| Confirmation email to the customer | Needs setup | Reference number, price range, next steps and the photo link. Needs the email password. |
| Text messages | Not planned | The owner chose email only (no paid texting service). |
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

## D2. Walk-throughs (room maps)

| Feature | Status | Notes |
|---|---|---|
| Room map | Works | Dashboard → Walk-throughs, or "Walk-through (rooms)" on a lead or job. Rooms grouped by floor, with a status color: not started, information captured, needs more information, ready for estimate, completed. |
| Room details | Works | Tap a room: name, nicknames ("TV room"), floor, size, ceiling height, each surface (yes/no, color, product, finish, coats), prep, instructions, customer requests, crew notes. Saves automatically. |
| No duplicates | Works | Adding a room that already exists by name or nickname is blocked; a renamed room keeps its old name as a nickname. |
| Estimate from rooms | Works | Uses your Pricing page rules, the same as the website estimate. |
| Voice walk-through | Works (needs a real try) | Tap the microphone and talk like you would to the crew. Every few seconds what you said becomes proposed changes under "To confirm" (one card per room, with "from → to" when it changes something). Tap ✓ to apply, ✕ to drop, or "Apply all". When it isn't sure which room you mean, it asks. Works in Chrome on Android and Safari on iPad; you can also type. Uses Gemini in your Google project (well under a cent per walk-through). |
| Crew room sheet | Works | On each job (Rooms): colors, finishes, coats, what not to paint, prep and notes for every room, with "ask" where something isn't decided. Print room sheet for paper. No prices. |
| Tablet mode | Works | Big tiles for the field (Dashboard → Tablet mode, or offered on a tablet). Tick "Open this on start" so the tablet always opens there. |

## D3. Ratings and reviews

| Feature | Status | Notes |
|---|---|---|
| Customer rating on the tablet | Works | Tablet mode → Customer rating (or the button on a job). Stars, optional name and email, optional link to write a review. Never required. |
| Review page | Works (email needs the mailbox set up) | From the emailed link, no account. The customer chooses whether it may appear on the website. |
| Approving reviews | Works | Dashboard → Reviews: approve for the website (only with the customer's OK) or hide. You get an email for each new review. |
| Reviews on the website | Works | "What customers say" on the home page and a Reviews page, approved reviews only. Hidden until the first one is approved. |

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
| Website theme | Works | Settings → Website theme: 7 themes, light and dark (incl. Logo Blue, Crisp White, Warm Professional, Dark Professional), each with its own look (corners, spacing, shadows, header, headings), or your own. Preview (only you), then "Use for everyone". |
| Invite someone (Owner or Staff) | Works | Settings → Invite someone. It shows a ready-to-paste message with the link (Copy message). They open it and choose a password. See `GUIDE-DAD-AND-BROTHER.md`. |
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
| Text messages | Not wanted (owner, 16 Dec 2026): everything goes by email. | – |
| Email | Your Yahoo mailbox and an app password | Free |
| AI pictures | Google Cloud (already on) | About 4¢ a picture, with your monthly cap |
| Domain name | Not chosen yet | About $15–25 a year |

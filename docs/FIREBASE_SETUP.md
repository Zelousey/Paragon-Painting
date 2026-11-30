# Firebase setup (owner steps)

The code runs today against local emulators (a fake project called `demo-paragon`). The real project is **paragon-611c8**. To go live,
Paragon needs its own Firebase project. These steps are done once, in a browser, signed in with
the Google account that should own the business data (ideally a business account, not personal).

## 1. Create the project
1. Go to console.firebase.google.com → **Create a project** → name it `paragon-painting`.
2. Google Analytics: **off** (not needed; we track sources ourselves).

## 2. Billing (required for Cloud Functions)
1. Project overview → **Upgrade** → **Blaze (pay as you go)**.
2. Set a **budget alert** (e.g. $10/month) in the billing settings. At our volume the expected cost is
   a few dollars a month or less; the alert is a safety net.

## 3. Sign-in
1. Build → **Authentication** → Get started.
2. Sign-in method → enable **Anonymous** (lets the estimate form upload photos safely) and
   **Email/Password** (staff).
3. Settings → **upgrade to Identity Platform** (free at our size) → enable **multi-factor
   authentication** with **TOTP** (authenticator app). Staff will not be able to see any customer data
   without it: the security rules require two-step sign-in.

## 4. Database and photo storage
1. Build → **Firestore Database** → Create database → **Production mode** → location
   **nam5 (United States)**. The location can't be changed later.
2. Build → **Storage** → Get started → Production mode → same location.

## 5. Web app settings
Project settings → **Your apps** → add a **Web** app named "Paragon website" → copy the
`firebaseConfig` values into `.env.local` (see `.env.example`), or send them to Claude.
These values are public identifiers, not passwords.

## 6. Housekeeping rules (after the first deploy)
- **Photo upload clean-up:** Google Cloud console → Cloud Storage → the bucket → Lifecycle → add rule:
  *Delete object*, condition *age 7 days*, *prefix* `estimate-uploads/`. (Removes photos from forms
  that were never sent. Submitted photos are copied to `estimates/` and are not affected.)
- **Rate-limit records:** Firestore → TTL policies → collection `rateLimits`, field `expireAt`.
- **Backups:** Firestore → Disaster recovery → enable **point-in-time recovery** and a **daily backup**.

## 7. Deploying (to decide in Milestone 1b)
Two options: (a) the owner runs `firebase deploy` from a computer once Claude has prepared it, or
(b) GitHub Actions deploys automatically after review, using a key stored as a GitHub secret.
The website itself can be hosted by **Firebase App Hosting** connected to this GitHub repository.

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

## 7. Deploys (decided 2026-11-30: automatic from GitHub)

**Rules, indexes and functions** are deployed by `.github/workflows/deploy.yml` after a change is
merged into `main` and its tests pass. It signs in with a Google Cloud service account whose key is
stored as the GitHub secret `FIREBASE_SERVICE_ACCOUNT`. One-time set-up:

1. console.cloud.google.com → choose project **paragon-611c8** (top bar).
2. **IAM & Admin → Service Accounts → Create service account**: name `github-deploy` → Create and continue.
3. Grant these roles (Add another role for each), then Done:
   Firebase Admin · Cloud Functions Admin · Cloud Run Admin · Service Account User ·
   Artifact Registry Administrator · Service Usage Admin
4. Open `github-deploy` → **Keys → Add key → Create new key → JSON**. A file downloads.
   Treat it like a password: never email it or paste it in a chat.
5. GitHub → `Zelousey/paragon-painting` → **Settings → Secrets and variables → Actions → New repository
   secret**: name `FIREBASE_SERVICE_ACCOUNT`, value = the whole contents of the file (open it in a text
   editor, select all, copy). Save, then **delete the downloaded file** from the computer.
6. If a deploy later fails with "permission denied", the log names the missing role; add it in step 3.
   To revoke access at any time: delete the key (step 4 page) or the whole service account.

**The website** is deployed by **Firebase App Hosting** (set up when the first version is merged into
`main`): Firebase console → Build → App Hosting → Get started → connect GitHub → repository
`Zelousey/paragon-painting`, root directory `/`, live branch `main`, automatic rollouts on.

## 8. First sign-in as the owner (after the first deploy)
1. Firebase console → Authentication → **Settings → upgrade to Identity Platform** (if not done yet).
   The deploy then switches on authenticator-app two-step codes automatically
   (`scripts/enable-totp.mjs`; the console itself only offers text-message codes).
2. Authentication → **Users → Add user**: `paragonpainting@yahoo.com` and a strong password
   (this is the email on the owner list in `functions/.env.paragon-611c8`).
3. On the website, go to `/staff/sign-in`, sign in, and follow **Set up two-step sign-in** with an
   authenticator app (Google Authenticator, Microsoft Authenticator, …).
4. Sign in again (password + 6-digit code) → the dashboard offers **"I'm the owner: claim owner
   access"** → leads appear.
5. Other staff: add their account in Authentication → Users, give them a role in the dashboard's
   **Staff access** box, and they set up their own two-step sign-in.

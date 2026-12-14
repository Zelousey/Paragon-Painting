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

## 8. First sign-in as the owner
1. Authentication → **Users → Add user**: `groccia07@gmail.com` and a long, unique password
   (the email on the owner list in `functions/.env.paragon-611c8`).
2. On the website, go to `/staff/sign-in` and sign in.
3. The dashboard offers **"I'm the owner: claim owner access"**. This works only once: after the owner
   exists, nobody else can claim it.
4. Other staff: add their account in Authentication → Users, then give them a role in the dashboard's
   **Staff access** box.

## 9. Email notifications for new estimate requests (2026-12-14)
Requests always appear on the dashboard (Leads). To also get an email for each one:
1. In the Gmail account that should send them (for example groccia07@gmail.com): Google Account →
   Security → turn on **2-Step Verification** → **App passwords** → create one called "Paragon website".
   Copy the 16-character password. (Yahoo works too: Account Security → Generate app password.)
2. Dashboard → **Settings** → Email notifications: choose Gmail, enter that mailbox, paste the app
   password, **Save mailbox**, then **Send a test email**.
3. The list of who receives them starts as paragonpainting@yahoo.com and groccia07@gmail.com and can be
   changed on the same page.
To stop sending, delete the app password in the email account.

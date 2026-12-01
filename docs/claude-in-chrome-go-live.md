# Prompt for Claude in Chrome — Ratna Aura goes live on Google Play (production, real payments)

Order: Step A (you) → Parts 1–3 (Claude in Chrome) → Step B (you: new build) → Parts 4–6 (Claude in Chrome).
Google reviews the production request and the release; each can take up to 7 days.

## Step A — you, by hand (bank and tax details are yours to type)
1. Play Console → **Settings → Payments profile**. If it is not set up yet: create it as an individual with your
   legal name, address in Mumbai, PAN, and the bank account where Google will pay you. Google may verify the bank
   with a small deposit. Without this profile Play Console cannot sell anything.
2. Decide which Gmail will be the **reviewer account** (a fresh Gmail without 2-Step Verification is best, for
   example ratnaaura.review@gmail.com). Sign in to Ratna Aura with it once.
3. Check that **Settings → Admin panel** shows in the app for your own account. If not, make yourself admin once
   (Supabase → SQL Editor, the query in README → "Make yourself admin").

---

You are helping me (the owner) take my Android app **Ratna Aura** (package `raksha.ratnaaura`) from closed testing to
**production on Google Play with real payments**. I am signed in to Google Play Console, Google Cloud Console, GitHub
(ramee0306-creator) and Supabase in this browser. Work step by step, in order. **Stop and ask me before** anything that
costs money, anything you cannot undo, creating any account, and any file upload or download (tell me exactly which
file, then wait). Never show passwords, keys, secrets or tokens in the chat. Report briefly after each part.

Reference: https://github.com/ramee0306-creator/ratna-aura/blob/main/README.md (section "Real payments").

### Part 1 — Apply for production access (Play Console → Ratna Aura → Dashboard)
1. Click **Apply for production** and answer honestly. Ask me for anything you don't know. Suggested answers:
   - How did you recruit testers? *Friends, family and colleagues with Android phones, invited by e-mail list.*
   - How did testers use the app? *Made kundlis, daily rashifal and panchang, Kundli Milan, numerology, palm
     reading and Ask AI, in English, Hindi and other Indian languages.*
   - Feedback and changes: **ask me** what feedback I received and what changed (e.g. translations finished for
     the report-answer screen; real payments added).
   - Is the app ready for production? *Yes.* Expected installs in year one: **ask me**.
2. Submit and tell me the status.

### Part 2 — Products (Play Console → Monetize with Play → Products)
Prices are in Indian rupees **including GST**; availability: India.
1. **One-time products**: create three, each active:
   | Product ID | Name | Description | Price |
   |---|---|---|---|
   | `q10` | 10 credits | 10 credits for Ask AI, AI astrologers and paid tools | ₹74 |
   | `q30` | 30 credits | 30 credits for Ask AI, AI astrologers and paid tools | ₹194 |
   | `q100` | 100 credits | 100 credits for Ask AI, AI astrologers and paid tools | ₹524 |
   The IDs must be exactly these (they cannot be changed later).
2. **Subscriptions** → create subscription ID `premium`, name *Ratna Aura Premium*, benefits: *Every paid tool
   included*, *Ask AI every day*, *Bonus credits every period*. Add three **auto-renewing base plans**, each active:
   | Base plan ID | Billing period | Price |
   |---|---|---|
   | `monthly` | 1 month | ₹299 |
   | `quarterly` | 3 months | ₹749 |
   | `yearly` | 1 year | ₹2,249 |
   On `yearly` add an **offer**: ID `trial7`, eligibility *New customer acquisition*, phase *Free trial, 7 days*.
   Activate it.
3. Monetization setup / Subscriptions settings: turn on the **grace period** (default length is fine).

### Part 3 — RevenueCat (confirms payments to our server)
1. **Ask me to confirm**, then sign up at https://app.revenuecat.com with velqorasupport99@gmail.com (free plan).
   Create project *Ratna Aura* → add app → **Google Play Store**, package `raksha.ratnaaura`.
2. Service account (RevenueCat shows a guide; follow it):
   - Google Cloud Console (the Ratna Aura project): enable **Google Play Android Developer API** and **Google
     Play Developer Reporting API**.
   - IAM → Service accounts → create `revenuecat` with roles **Pub/Sub Editor** and **Monitoring Viewer**.
   - Keys → Add key → JSON. **Ask me** to save the downloaded file, then ask me to upload it in RevenueCat
     (Service account credentials JSON). Afterwards tell me to delete the file from my Downloads.
   - Play Console → Users and permissions → Invite new user → the service account's e-mail → app Ratna Aura →
     permissions **View app information**, **View financial data**, **Manage orders and subscriptions** → invite.
   (RevenueCat may say the credentials are "not valid yet": that can take up to 36 hours. Continue anyway.)
3. RevenueCat → app settings → **Google developer notifications**: connect / create the Pub/Sub topic, copy the
   topic name into Play Console → Monetization setup → **Real-time developer notifications** → Save → Send test
   notification.
4. RevenueCat → Products → import from Google Play: `q10`, `q30`, `q100` and the subscription base plans
   (`premium:monthly`, `premium:quarterly`, `premium:yearly`).
5. RevenueCat → **API keys** → copy the public **Google Play** key (starts with `goog_`). In GitHub →
   https://github.com/ramee0306-creator/ratna-aura/settings/variables/actions → **New repository variable**:
   name `REVENUECAT_ANDROID_KEY`, value = that key. (It is a public key; it is fine in the app.)
6. Webhook secret — create one random 40-character string of letters and digits and keep it to yourself (never in
   chat). Use it in both places:
   - Supabase dashboard → project `rthnktnardwvpngivlpg` → Edge Functions → **Secrets** → add
     `REVENUECAT_WEBHOOK_SECRET` = the string.
   - RevenueCat → Integrations → **Webhooks** → new: URL
     `https://rthnktnardwvpngivlpg.supabase.co/functions/v1/revenuecat`, Authorization header value
     `Bearer <the string>`, environment *Production and Sandbox*, all events → Save → **Send test event**: it must
     answer 200. If not, tell me the status code.
7. Then tell me Part 3 is done, so I can start Step B.

## Step B — you: the new app build (with real payments inside)
1. GitHub → Actions → **Build for Google Play** → Run workflow (main). About 20–30 minutes.
2. When green, download the artifact **ratna-aura-aab** from that run, unzip it, keep the `.aab` ready.
Then go back to Claude in Chrome and say "Continue with Part 4".

### Part 4 — Test a real purchase safely (license testing)
1. Play Console → Settings (all apps) → **License testing** → add my Gmail and the reviewer Gmail → Save.
   (License testers are never charged.)
2. Ratna Aura → Test and release → Testing → **Closed testing** → Create new release → **ask me to upload** the new
   `.aab` → release notes *Real payments through Google Play.* → Save → send for review (changes in closed testing
   are usually reviewed quickly).
3. When the update is available, ask me to: update the app on my phone → Settings → **Admin panel** → Payments →
   **Live** → buy the 10-credit pack with the test card → check the balance rises by 10. Then gift 200 credits to
   the reviewer Gmail (Admin panel → Gift credits). Wait for my "it works".

### Part 5 — App access for Google's reviewers
Policy and programs → App content → **App access** → edit the instruction: *Tap Continue with Google and sign in with
the account below. It already has 200 credits, so every paid tool can be tried without paying. Premium can be
tested with a Google Play license-test card.* Username = the reviewer Gmail, password = ask me to type it myself into
the form. Save.

### Part 6 — Production release (only after Part 1 is approved)
1. Test and release → **Production** → Countries/regions: **India**.
2. Create new release → **Add from library** → the same version I tested in Part 4 → release name `1.0.0` →
   release notes (en-IN): *Ratna Aura is here: kundli, Kundli Milan, rashifal, panchang, numerology, palm reading
   and AI astrologers in English and 30 Indian languages.* → Next.
3. Rollout: **100%** unless I say otherwise. Fix anything marked as an error; ask me about warnings.
4. Publishing overview → **Send changes for review** → report the status. When Google approves, the app is public at
   https://play.google.com/store/apps/details?id=raksha.ratnaaura

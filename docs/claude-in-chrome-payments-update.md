# Prompt for Claude in Chrome — Ratna Aura 1.1.0: real payments update

Ratna Aura 1.0.0 is in production as a free beta (payments in test mode). This update turns on real Google Play
payments. Order: Step A (you) → Parts 1–2 (Claude in Chrome) → Step B (you: new build) → Parts 3–5.

## Step A — you, by hand (bank and tax details are yours to type)
1. Play Console → **Settings → Payments profile**: set it up as an individual (legal name, Mumbai address, PAN,
   bank account for Google's payouts). Google may verify the bank with a small deposit.
2. Have a reviewer Gmail ready (a fresh Gmail without 2-Step Verification), signed in to Ratna Aura once.
3. Check that **Settings → Admin panel** shows in the app for your account (if not: README → "Make yourself admin").
**Do not run "Build for Google Play" yet** — the build must happen after Part 2 adds the RevenueCat key.

---

You are helping me (the owner) add **real Google Play payments** to my Android app **Ratna Aura** (package
`raksha.ratnaaura`, already live in production as a free beta). I am signed in to Google Play Console, Google Cloud
Console, GitHub (ramee0306-creator) and Supabase in this browser. Work step by step, in order. **Stop and ask me
before** anything that costs money, anything you cannot undo, creating any account, and any file upload or download
(tell me exactly which file, then wait). Never show passwords, keys, secrets or tokens in the chat. Report briefly
after each part. Do not touch the Production track until Part 5.

### Part 1 — Products (Play Console → Monetize with Play → Products)
First check Settings → Payments profile is complete; if not, stop and tell me.
Prices are in Indian rupees **including GST**; availability: India.
1. **One-time products**, each active (IDs must be exactly these; they can never be changed):
   | Product ID | Name | Description | Price |
   |---|---|---|---|
   | `q10` | 10 credits | 10 credits for Ask AI, AI astrologers and paid tools | ₹74 |
   | `q30` | 30 credits | 30 credits for Ask AI, AI astrologers and paid tools | ₹194 |
   | `q100` | 100 credits | 100 credits for Ask AI, AI astrologers and paid tools | ₹524 |
2. **Subscriptions** → subscription ID `premium`, name *Ratna Aura Premium*, benefits *Every paid tool included*,
   *Ask AI every day*, *Bonus credits every period*. Three **auto-renewing base plans**, each active:
   | Base plan ID | Billing period | Price |
   |---|---|---|
   | `monthly` | 1 month | ₹299 |
   | `quarterly` | 3 months | ₹749 |
   | `yearly` | 1 year | ₹2,249 |
   On `yearly` add offer ID `trial7`: eligibility *New customer acquisition*, phase *Free trial, 7 days*. Activate.
3. Subscription settings: turn on the **grace period** (default length).

### Part 2 — RevenueCat (confirms payments to our server)
1. **Ask me to confirm**, then sign up at https://app.revenuecat.com with velqorasupport99@gmail.com (free plan).
   Create project *Ratna Aura* → add app → **Google Play Store**, package `raksha.ratnaaura`.
2. Service account (follow RevenueCat's guide):
   - Google Cloud Console (the Ratna Aura project): enable **Google Play Android Developer API** and **Google Play
     Developer Reporting API**.
   - IAM → Service accounts → create `revenuecat` with roles **Pub/Sub Editor** and **Monitoring Viewer**.
   - Keys → Add key → JSON. **Ask me** to save the file, then to upload it in RevenueCat (service account
     credentials JSON). Afterwards remind me to delete the file from Downloads.
   - Play Console → Users and permissions → Invite new user → the service account e-mail → app Ratna Aura →
     **View app information**, **View financial data**, **Manage orders and subscriptions** → invite.
   (RevenueCat may say "credentials not valid yet" for up to 36 hours. Continue.)
3. RevenueCat app settings → **Google developer notifications** → connect / create the Pub/Sub topic → copy the topic
   into Play Console → Monetization setup → **Real-time developer notifications** → Save → Send test notification.
4. RevenueCat → Products → import `q10`, `q30`, `q100`, `premium:monthly`, `premium:quarterly`, `premium:yearly`.
5. RevenueCat → **API keys** → copy the public Google Play key (starts with `goog_`) → GitHub
   https://github.com/ramee0306-creator/ratna-aura/settings/variables/actions → **New repository variable**
   `REVENUECAT_ANDROID_KEY` = that key.
6. Make one random 40-character string of letters and digits (keep it private) and use it in both places:
   - Supabase dashboard → project `rthnktnardwvpngivlpg` → Edge Functions → **Secrets** → add
     `REVENUECAT_WEBHOOK_SECRET`.
   - RevenueCat → Integrations → **Webhooks** → URL `https://rthnktnardwvpngivlpg.supabase.co/functions/v1/revenuecat`,
     Authorization header `Bearer <the string>`, environment *Production and Sandbox*, all events → Save →
     **Send test event** → must answer 200 (else tell me the code).
7. Tell me Part 2 is done so I can do Step B.

## Step B — you: build version 1.1.0
1. GitHub → Actions → **Build for Google Play** → Run workflow (main). About 20–30 minutes.
2. Download artifact **ratna-aura-aab** from that run, unzip, keep the `.aab` ready (version code 300 or higher).
Then tell Claude in Chrome: "Continue with Part 3".

### Part 3 — Internal test with a license tester (no one is charged)
1. Play Console → Settings (all apps) → **License testing** → add my Gmail and the reviewer Gmail → Save.
2. Ratna Aura → Test and release → Testing → **Internal testing** → Testers: create list "Owner" with my Gmail →
   copy the opt-in link for me.
3. Internal testing → Create new release → **ask me to upload** the new `.aab` → release name `1.1.0` → notes
   *Real payments through Google Play.* → Save → Roll out to internal testing.
4. Ask me to: open the opt-in link, accept, update Ratna Aura from Play → in the app Settings → **Admin panel** →
   Payments → **Live** → buy the **10-credit pack** with the test card → check the balance rises by 10 → buy
   **Premium monthly** with the test card → check Premium shows as active → then set Payments back to **Test**
   (production users still have 1.0.0 until Part 5). Wait for my "it works".

### Part 4 — App access for reviewers
Ask me to gift 200 credits to the reviewer Gmail (Admin panel → Gift credits). Then Policy and programs → App content
→ **App access** → edit: *Tap Continue with Google and sign in with the account below. It already has 200 credits, so
every paid tool can be tried without paying. Purchases can be tested with a Google Play license-test card.*
Username = reviewer Gmail; ask me to type the password myself. Save.

### Part 5 — Production update (only after 1.0.0 is approved and live)
1. Publishing overview: if 1.0.0 is still "In review", stop and tell me — wait for approval first.
2. Test and release → **Production** → Create new release → **Add from library** → version 1.1.0 (the one tested in
   Part 3) → release name `1.1.0` → notes (en-IN): *Buy credits and Premium securely through Google Play. Report
   screen now in all 31 languages.* → Next → fix errors, read me warnings → Save → show me the summary.
3. After my OK: Publishing overview → **Send changes for review**.
4. When Google approves 1.1.0, remind me to set Admin panel → Payments → **Live** (this ends the free test credits).

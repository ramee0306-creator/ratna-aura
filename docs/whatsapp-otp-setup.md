# Mobile sign-in with WhatsApp OTP — setup

Ratna Aura signs people in with **Google** (free) or their **mobile number**: the 6-digit code is delivered on
**WhatsApp** (Meta "Authentication" message, about ₹0.12 each, no DLT registration needed).

How it works: the app asks Supabase for a phone code → Supabase calls our `send-otp` function (its "Send SMS hook")
→ the function checks limits (5 codes per number per day, 300 per hour overall) and sends the code with Meta's
WhatsApp Cloud API → the user types the code → Supabase signs them in.

Order: Step A (you) → Parts 1–3 (Claude in Chrome, with you) → Step B (you: build) → test → release.

## Step A — you
1. A **spare mobile number** (any SIM you own) that is **not on WhatsApp**. If it is, delete that WhatsApp account
   first (WhatsApp → Settings → Account → Delete account). It will receive one verification SMS or call.
2. A debit/credit card for Meta's billing (codes are charged by Meta, about ₹0.12 each).

---

You are helping me (the owner) set up WhatsApp sign-in codes for my Android app **Ratna Aura**. I am signed in to
Facebook/Meta, Supabase and GitHub (ramee0306-creator) in this browser. Work step by step. **Stop and ask me before**
creating any account, anything that costs money, anything you cannot undo, and whenever a code, password, token or
secret is needed — open the right box and let me type or paste it myself. Never show tokens or secrets in the chat.
Report briefly after each part.

### Part 1 — Meta (WhatsApp Business Platform)
1. https://business.facebook.com → if I have no business portfolio, **ask me**, then create one: name *Ratna Aura*,
   my name *Rameez Rajewali Shaikh*, e-mail velqorasupport99@gmail.com.
2. https://developers.facebook.com/apps → Create app → use case **"Connect with customers through WhatsApp"** →
   app name *Ratna Aura OTP* → connect it to the Ratna Aura business portfolio.
3. WhatsApp → **API Setup** → **Add phone number**: display name *Ratna Aura*, category *Entertainment* (or the
   closest), description *Vedic astrology app*. Ask me for the spare number and let me enter the verification code.
4. WhatsApp Manager → **Payment settings / Billing** → ask me to add my card (currency INR).
5. WhatsApp Manager → **Message templates** → Create template:
   - Category **Authentication**, name `ratna_aura_otp`, language **English** (note whether Meta shows the language
     code as `en` or `en_US` and tell me).
   - Code delivery: **Copy code**, button text *Copy code*.
   - Tick *Add security recommendation* and *Add expiry time*: **10 minutes**.
   - Submit, and tell me when its status is **Active / Approved**.
6. Business settings → Users → **System users** → Add `ratna-aura-otp` (role Admin) → **Assign assets**: the app
   *Ratna Aura OTP* (full control) and the WhatsApp account (full control) → **Generate new token** → app *Ratna
   Aura OTP*, expiry **Never**, permissions `whatsapp_business_messaging` and `whatsapp_business_management`.
   **Stop**: I will copy the token into a private note myself.
7. WhatsApp → API Setup → tell me the **Phone number ID** of the Ratna Aura number (it is not secret).

### Part 2 — Supabase (project rthnktnardwvpngivlpg)
1. Edge Functions → **Secrets** → add (I paste the token myself):
   - `WHATSAPP_TOKEN` = the system-user token
   - `WHATSAPP_PHONE_NUMBER_ID` = the Phone number ID
   - `WHATSAPP_TEMPLATE` = `ratna_aura_otp`
   - `WHATSAPP_TEMPLATE_LANGUAGE` = `en` (or `en_US` if Meta showed that)
2. Authentication → **Hooks** → Add hook → **Send SMS hook** → type **HTTPS** → URL
   `https://rthnktnardwvpngivlpg.supabase.co/functions/v1/send-otp` → **Generate secret** → stop: I copy the whole
   secret (it starts with `v1,whsec_`) and add it in Edge Functions → Secrets as `SEND_SMS_HOOK_SECRET`. Then enable
   and save the hook.
3. Authentication → Sign In / Providers → **Phone** → enable. If it insists on an SMS provider, choose any (e.g.
   Twilio) and fill each field with `hook` — the Send SMS hook replaces it. OTP length **6**, OTP expiry **600** seconds.
   Under **Test phone numbers and OTPs** add `919000000001=246810` (for Google's reviewers; no message is sent). Save.
4. Authentication → **Rate limits** → *SMS / OTP messages sent per hour*: **300**. Save.
5. Check Edge Functions shows a function **send-otp** (deployed automatically from GitHub). If missing, tell me.

### Part 3 — GitHub
https://github.com/ramee0306-creator/ratna-aura/settings/variables/actions → New repository variable
`PHONE_LOGIN` = `1`. Then tell me "Part 3 done" and STOP.

## Step B — you: build and test
1. GitHub → Actions → **Build for Google Play** → Run workflow → download **ratna-aura-aab** when green.
2. Upload it to **Internal testing** (Claude in Chrome can prepare the release), update the app on your phone.
3. Sign in screen: type your own mobile number → **Send OTP** → the code arrives on **WhatsApp** → enter it.
   Google sign-in must still work too.
4. Then release that version to **Production**, and update **App access** for reviewers: mobile `9000000001`,
   code `246810` (or the Google reviewer account).

If no WhatsApp message arrives: Supabase → Edge Functions → send-otp → **Logs** shows Meta's reason (for example
"template not approved" or "recipient not on WhatsApp").

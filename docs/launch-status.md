# Launch status — open items (updated 12 Dec 2026)

## Done
- Ratna Aura **1.2.0** (version code 600) live in production (released 10 Dec) and in internal testing.
- App access for reviewers updated (test number 9000000001 / code 246810, Google sign-in).
- Meta business info changed to Ratna Aura (business still "Unverified" with Meta — optional).
- WhatsApp template `ratna_aura_otp`: **Active**.
- `SECRETS_TOKEN` removed from GitHub secrets.
- Server: `send-otp` (WhatsApp OTP) and `earlycaves` (website payments) deployed.

## Open
1. **WhatsApp number not registered** (status "Pending") — mobile-number login cannot send codes until it is.
   Graph API Explorer → app "Ratna Aura OTP" → POST `<phone-number-id>/register` with
   `messaging_product=whatsapp` and a 6-digit `pin` (the owner types it and keeps it privately) → expect
   `{"success": true}`. If the token expired: reload, generate a fresh token, set it up again.
2. **Google Payments "Issue with account"** (owner):
   - Play Console → Payments profile → View application → Resume Application → Generate OTP → upload PAN and an
     address proof (Aadhaar / passport / driving licence / voter ID) → video check in Chrome.
   - India-only payments account → Add payment method → bank account.
   - Then look again for "Enroll for the 15% service fee" (cross-border BillDesk verification is in progress).
3. **Claude API billing** — balance US$5, auto-reload off after a failed card payment. Owner fixes or adds the card
   (check that international/online payments are enabled with the bank), then: auto-reload US$10 when below US$5,
   monthly limit US$30.
4. **Admin panel → Payments**: confirm Test or Live. Switch to Live only after item 2 is fixed; then one test
   purchase (RevenueCat still shows no transactions).
5. **Earlycaves ₹70 test purchase** with the Ratna Aura Gmail → expect a row in `web_payments` and +10 credits.
6. After item 1: test mobile login with a WhatsApp number other than the sending number.
7. Later: GitHub workflow actions off Node.js 20; native-speaker translation review; lawyer review of policies.

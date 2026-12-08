// Receives Earlycaves payment notifications (website payment page) and adds the bought credits.
//
//   POST /earlycaves?key=<EARLYCAVES_WEBHOOK_KEY>   body: Earlycaves webhook payload
//
// Set up: Earlycaves → Digital products → ⋮ → Edit → Customize → Webhook Configuration: Webhook URL
// https://<project>.supabase.co/functions/v1/earlycaves?key=<secret> and Webhook key <the same secret>.
// The account is found by the buyer's e-mail, then mobile number. Each payment (UTR) is credited once; payments that
// match no account or no pack are kept as "unmatched" / "unknown_amount" for the admin panel.
import { cleanWebPacks, earlycavesPayment, webhookKeyMatches } from '../_shared/earlycaves.ts';
import { errorResponse, json } from '../_shared/http.ts';
import { setting } from '../_shared/settings.ts';
import { admin } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return errorResponse(405, 'Method not allowed');

  const raw = await req.text();
  let body: Record<string, unknown> = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    body = Object.fromEntries(new URLSearchParams(raw));
  }

  const h = req.headers;
  const keyOk = webhookKeyMatches(
    [
      new URL(req.url).searchParams.get('key'),
      h.get('x-webhook-key'),
      h.get('webhook-key'),
      h.get('x-api-key'),
      h.get('x-earlycaves-key'),
      h.get('authorization'),
      typeof body.key === 'string' ? body.key : null,
      typeof body.webhookKey === 'string' ? body.webhookKey : null,
    ],
    Deno.env.get('EARLYCAVES_WEBHOOK_KEY'),
  );
  if (!keyOk) return errorResponse(401, 'Unauthorized');

  const payment = earlycavesPayment(body, cleanWebPacks(await setting<unknown[]>('web_packs', [])));
  if (payment.kind === 'ignore') {
    console.log('earlycaves: ignored', payment.reason);
    return json({ ok: true, ignored: payment.reason });
  }

  const db = admin();
  let userId: string | null = null;
  for (const contact of [payment.email, payment.phone]) {
    if (!contact || userId) continue;
    const { data } = await db.rpc('find_user', { p_contact: contact });
    if (typeof data === 'string') userId = data;
  }
  // The account may exist in auth but not yet have a profile row (never opened the app after signing up).
  if (userId) {
    const { data: profile } = await db.from('profiles').select('id').eq('id', userId).maybeSingle();
    if (!profile) userId = null;
  }

  const status = payment.credits === null ? 'unknown_amount' : userId ? 'credited' : 'unmatched';
  const { error: insertError } = await db.from('web_payments').insert({
    provider: 'earlycaves',
    reference: payment.reference,
    amount_inr: payment.amountInr,
    name: payment.name,
    email: payment.email,
    phone: payment.phone,
    status,
    user_id: userId,
    credits: payment.credits,
  });
  if (insertError) {
    if (insertError.code === '23505') return json({ ok: true, duplicate: true }); // already handled
    console.error('earlycaves: could not record payment', insertError.message);
    return errorResponse(500, 'Could not record the payment'); // Earlycaves may retry
  }

  if (status === 'credited' && userId && payment.credits) {
    const { error } = await db.rpc('add_credits', {
      p_user: userId,
      p_credits: payment.credits,
      p_reason: 'purchase',
      p_reference: `web:earlycaves:${payment.reference}`,
    });
    if (error && error.code !== '23505') {
      console.error('earlycaves: could not add credits', error.message);
      await db.from('web_payments').update({ status: 'unmatched' }).eq('provider', 'earlycaves').eq('reference', payment.reference);
      return json({ ok: true, credited: false });
    }
  }
  console.log('earlycaves: payment', { status, credits: payment.credits });
  return json({ ok: true, status });
});

// AUTO-GENERATED from supabase/functions/earlycaves — do not edit by hand.
// Paste this whole file into the Supabase dashboard function editor.
// Regenerate with: npm run bundle-functions
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

// ---- _shared/earlycaves.ts ----
// Understanding Earlycaves payment notifications (webhooks). No network here, so it can be tested.
// Earlycaves sends { status, utrNo, amountPaid, phoneNumber, email, name, ...page link query parameters }.

type WebPack = { amountInr: number; credits: number };

type EarlycavesPayment =
  | {
      kind: 'payment';
      reference: string;
      amountInr: number;
      credits: number | null;
      email: string | null;
      phone: string | null;
      name: string | null;
    }
  | { kind: 'ignore'; reason: string };

const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

/** A 10-digit Indian mobile (with or without +91 / 0) as Supabase stores phones: "91" + 10 digits. */
function indianPhoneDigits(v: unknown): string | null {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  let d = String(v).replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `91${d}` : null;
}

/** Well-formed packs from app_settings.web_packs. */
function cleanWebPacks(value: unknown): WebPack[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (p): p is WebPack =>
      !!p && typeof p.amountInr === 'number' && p.amountInr > 0 && Number.isInteger(p.credits) && p.credits > 0 && p.credits <= 10000,
  );
}

function earlycavesPayment(body: unknown, packs: WebPack[]): EarlycavesPayment {
  if (!body || typeof body !== 'object') return { kind: 'ignore', reason: 'no body' };
  const b = body as Record<string, unknown>;
  if (String(b.status ?? '').toLowerCase() !== 'success') return { kind: 'ignore', reason: `status ${String(b.status)}` };
  const reference = str(b.utrNo, 100) ?? str(b.utr, 100) ?? str(b.orderId, 100);
  if (!reference) return { kind: 'ignore', reason: 'no payment reference' };
  const amountInr = Number(b.amountPaid ?? b.amount);
  if (!Number.isFinite(amountInr) || amountInr <= 0) return { kind: 'ignore', reason: 'no amount' };
  const pack = packs.find((p) => Math.abs(p.amountInr - amountInr) < 0.5);
  const email = str(b.email, 320)?.toLowerCase() ?? null;
  return {
    kind: 'payment',
    reference,
    amountInr: Math.round(amountInr * 100) / 100,
    credits: pack ? pack.credits : null,
    email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
    phone: indianPhoneDigits(b.phoneNumber ?? b.phone),
    name: str(b.name, 200),
  };
}

/**
 * Earlycaves' "Webhook key" — where it travels is not documented, so it is accepted from the URL (?key=…, which we
 * set ourselves in the webhook URL), a header, or the body. Any one exact match is enough.
 */
function webhookKeyMatches(candidates: (string | null | undefined)[], secret: string | undefined): boolean {
  if (!secret || secret.length < 20) return false;
  return candidates.some((c) => typeof c === 'string' && sameText(c.replace(/^Bearer\s+/i, '').trim(), secret));
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---- _shared/http.ts ----
// Small helpers shared by all server functions.

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function errorResponse(status: number, message: string, details?: unknown): Response {
  return json({ error: message, ...(details ? { details } : {}) }, status);
}

async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

// ---- _shared/supabase.ts ----
// Server-side Supabase access. Uses the SECRET service key, which exists only
// on the Supabase server — it is never shipped inside the mobile app.

let adminClient: SupabaseClient | null = null;

function admin(): SupabaseClient {
  if (!adminClient) {
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not available');
    adminClient = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return adminClient;
}

/** Returns the signed-in user for this request, or null if the login token is missing/invalid. */
async function getUser(req: Request): Promise<User | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

// ---- _shared/settings.ts ----
// Reading the app_settings table (switches the admin can change without an app update).

/** A setting's value, or `fallback` if it is missing or of the wrong type. */
async function setting<T>(key: string, fallback: T): Promise<T> {
  const { data } = await admin().from('app_settings').select('value').eq('key', key).maybeSingle();
  const value = data?.value as unknown;
  return value !== undefined && value !== null && typeof value === typeof fallback ? (value as T) : fallback;
}

// ---- earlycaves/index.ts ----
// Receives Earlycaves payment notifications (website payment page) and adds the bought credits.
//
//   POST /earlycaves?key=<EARLYCAVES_WEBHOOK_KEY>   body: Earlycaves webhook payload
//
// Set up: Earlycaves → Digital products → ⋮ → Edit → Customize → Webhook Configuration: Webhook URL
// https://<project>.supabase.co/functions/v1/earlycaves?key=<secret> and Webhook key <the same secret>.
// The account is found by the buyer's e-mail, then mobile number. Each payment (UTR) is credited once; payments that
// match no account or no pack are kept as "unmatched" / "unknown_amount" for the admin panel.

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

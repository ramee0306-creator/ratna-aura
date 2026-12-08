// AUTO-GENERATED from supabase/functions/send-otp — do not edit by hand.
// Paste this whole file into the Supabase dashboard function editor.
// Regenerate with: npm run bundle-functions
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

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

// ---- _shared/whatsapp-otp.ts ----
// Sign-in codes by WhatsApp: Supabase Auth's "Send SMS" hook calls the send-otp function with the phone number and
// the code; these helpers check the hook's signature, the number and the code, and build Meta's message.

/** Codes go only to Indian mobile numbers (91 + 10 digits starting 6–9): the app is sold in India only. */
function indianMobileDigits(phone: unknown): string | null {
  if (typeof phone !== 'string') return null;
  const digits = phone.replace(/\D/g, '');
  return /^91[6-9]\d{9}$/.test(digits) ? digits : null;
}

type OtpRequest = { phone: string; otp: string };

/** The Send SMS hook body: { user: { phone }, sms: { otp } }. */
function parseSendSmsHook(body: unknown): OtpRequest | { error: string } {
  const b = (body ?? {}) as { user?: { phone?: unknown }; sms?: { otp?: unknown } };
  const phone = indianMobileDigits(b.user?.phone);
  if (!phone) return { error: 'Please use an Indian mobile number (+91).' };
  const otp = b.sms?.otp;
  if (typeof otp !== 'string' || !/^\d{4,10}$/.test(otp)) return { error: 'Invalid code' };
  return { phone, otp };
}

/** Meta Cloud API body for an approved "Authentication" template with a copy-code button. */
function whatsappOtpMessage(to: string, otp: string, template: string, language: string) {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'template',
    template: {
      name: template,
      language: { code: language },
      components: [
        { type: 'body', parameters: [{ type: 'text', text: otp }] },
        { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: otp }] },
      ],
    },
  };
}

/** The error shape Supabase Auth shows to the user when a hook refuses. */
function hookError(httpCode: number, message: string): Response {
  return new Response(JSON.stringify({ error: { http_code: httpCode, message } }), {
    status: httpCode,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function sha256Hex(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

/**
 * Checks the Standard Webhooks signature Supabase puts on hook calls: HMAC-SHA256 over "id.timestamp.body" with the
 * hook secret ("v1,whsec_<base64>" as Supabase shows it), sent as "v1,<base64>" in webhook-signature. Calls older
 * or newer than 5 minutes are refused.
 */
async function verifyHookSignature(
  body: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  secret: string | undefined,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!secret || !headers.id || !headers.timestamp || !headers.signature) return false;
  const ts = Number(headers.timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > 300) return false;
  const keyText = secret.replace(/^v1,/, '').replace(/^whsec_/, '');
  let keyBytes: Uint8Array;
  try {
    keyBytes = fromBase64(keyText);
  } catch {
    return false;
  }
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${headers.id}.${headers.timestamp}.${body}`)));
  const expected = toBase64(mac);
  return headers.signature
    .split(' ')
    .map((part) => part.replace(/^v1,/, ''))
    .some((given) => sameText(given, expected));
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---- send-otp/index.ts ----
// Sends sign-in codes by WhatsApp. Supabase Auth calls this as its "Send SMS" hook (Authentication → Hooks).
//
//   POST /send-otp   (signed by Supabase: webhook-id, webhook-timestamp, webhook-signature)
//   body: { user: { phone }, sms: { otp } }  ->  {}  or  { error: { http_code, message } }
//
// Secrets (Supabase → Edge Functions → Secrets): SEND_SMS_HOOK_SECRET (from the hook settings), WHATSAPP_TOKEN
// (Meta system-user token), WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TEMPLATE (approved Authentication template name),
// optional WHATSAPP_TEMPLATE_LANGUAGE (default en) and WHATSAPP_API_VERSION.

/** Codes per phone number per 24 hours, and codes per hour for the whole app (each one is a paid message). */
const MAX_PER_NUMBER_PER_DAY = 5;
const MAX_PER_HOUR = 300;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return hookError(405, 'Method not allowed');

  const body = await req.text();
  const signed = await verifyHookSignature(
    body,
    { id: req.headers.get('webhook-id'), timestamp: req.headers.get('webhook-timestamp'), signature: req.headers.get('webhook-signature') },
    Deno.env.get('SEND_SMS_HOOK_SECRET'),
  );
  if (!signed) return hookError(401, 'Unauthorized');

  let parsed;
  try {
    parsed = parseSendSmsHook(JSON.parse(body));
  } catch {
    return hookError(400, 'Invalid request');
  }
  if ('error' in parsed) return hookError(400, parsed.error);

  const token = Deno.env.get('WHATSAPP_TOKEN');
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  const template = Deno.env.get('WHATSAPP_TEMPLATE');
  if (!token || !phoneNumberId || !template) {
    console.error('send-otp: WhatsApp secrets are not set');
    return hookError(500, 'Mobile sign-in is not available right now. Please use Google sign-in.');
  }

  const { data: allowed, error } = await admin().rpc('allow_otp_send', {
    p_phone_hash: await sha256Hex(parsed.phone),
    p_max_per_day: MAX_PER_NUMBER_PER_DAY,
    p_max_per_hour: MAX_PER_HOUR,
  });
  if (error) {
    console.error('send-otp: limit check failed', error.message);
    return hookError(500, 'Could not send the code. Please try again.');
  }
  if (!allowed) return hookError(429, 'Too many codes for this number. Please try again later, or use Google sign-in.');

  const version = Deno.env.get('WHATSAPP_API_VERSION') || 'v23.0';
  const language = Deno.env.get('WHATSAPP_TEMPLATE_LANGUAGE') || 'en';
  const res = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(whatsappOtpMessage(parsed.phone, parsed.otp, template, language)),
  });
  if (!res.ok) {
    // Meta's error says why (e.g. the number has no WhatsApp, or the template is not approved). No code or number logged.
    const detail = await res.text().catch(() => '');
    console.error('send-otp: WhatsApp refused', res.status, detail.slice(0, 500));
    return hookError(502, 'Could not send the code on WhatsApp. Check that this number uses WhatsApp, or use Google sign-in.');
  }
  return new Response('{}', { headers: { 'Content-Type': 'application/json' } });
});

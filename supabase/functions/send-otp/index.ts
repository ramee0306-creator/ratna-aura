// Sends sign-in codes by WhatsApp. Supabase Auth calls this as its "Send SMS" hook (Authentication → Hooks).
//
//   POST /send-otp   (signed by Supabase: webhook-id, webhook-timestamp, webhook-signature)
//   body: { user: { phone }, sms: { otp } }  ->  {}  or  { error: { http_code, message } }
//
// Secrets (Supabase → Edge Functions → Secrets): SEND_SMS_HOOK_SECRET (from the hook settings), WHATSAPP_TOKEN
// (Meta system-user token), WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TEMPLATE (approved Authentication template name),
// optional WHATSAPP_TEMPLATE_LANGUAGE (default en) and WHATSAPP_API_VERSION.
import { admin } from '../_shared/supabase.ts';
import { hookError, parseSendSmsHook, sha256Hex, verifyHookSignature, whatsappOtpMessage } from '../_shared/whatsapp-otp.ts';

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

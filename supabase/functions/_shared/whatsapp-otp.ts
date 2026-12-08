// Sign-in codes by WhatsApp: Supabase Auth's "Send SMS" hook calls the send-otp function with the phone number and
// the code; these helpers check the hook's signature, the number and the code, and build Meta's message.

/** Codes go only to Indian mobile numbers (91 + 10 digits starting 6–9): the app is sold in India only. */
export function indianMobileDigits(phone: unknown): string | null {
  if (typeof phone !== 'string') return null;
  const digits = phone.replace(/\D/g, '');
  return /^91[6-9]\d{9}$/.test(digits) ? digits : null;
}

export type OtpRequest = { phone: string; otp: string };

/** The Send SMS hook body: { user: { phone }, sms: { otp } }. */
export function parseSendSmsHook(body: unknown): OtpRequest | { error: string } {
  const b = (body ?? {}) as { user?: { phone?: unknown }; sms?: { otp?: unknown } };
  const phone = indianMobileDigits(b.user?.phone);
  if (!phone) return { error: 'Please use an Indian mobile number (+91).' };
  const otp = b.sms?.otp;
  if (typeof otp !== 'string' || !/^\d{4,10}$/.test(otp)) return { error: 'Invalid code' };
  return { phone, otp };
}

/** Meta Cloud API body for an approved "Authentication" template with a copy-code button. */
export function whatsappOtpMessage(to: string, otp: string, template: string, language: string) {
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
export function hookError(httpCode: number, message: string): Response {
  return new Response(JSON.stringify({ error: { http_code: httpCode, message } }), {
    status: httpCode,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function sha256Hex(text: string): Promise<string> {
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
export async function verifyHookSignature(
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

// Understanding Earlycaves payment notifications (webhooks). No network here, so it can be tested.
// Earlycaves sends { status, utrNo, amountPaid, phoneNumber, email, name, ...page link query parameters }.

export type WebPack = { amountInr: number; credits: number };

export type EarlycavesPayment =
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
export function indianPhoneDigits(v: unknown): string | null {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  let d = String(v).replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `91${d}` : null;
}

/** Well-formed packs from app_settings.web_packs. */
export function cleanWebPacks(value: unknown): WebPack[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (p): p is WebPack =>
      !!p && typeof p.amountInr === 'number' && p.amountInr > 0 && Number.isInteger(p.credits) && p.credits > 0 && p.credits <= 10000,
  );
}

export function earlycavesPayment(body: unknown, packs: WebPack[]): EarlycavesPayment {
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
export function webhookKeyMatches(candidates: (string | null | undefined)[], secret: string | undefined): boolean {
  if (!secret || secret.length < 20) return false;
  return candidates.some((c) => typeof c === 'string' && sameText(c.replace(/^Bearer\s+/i, '').trim(), secret));
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

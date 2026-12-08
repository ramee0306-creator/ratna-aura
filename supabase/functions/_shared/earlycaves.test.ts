import { describe, expect, it } from 'vitest';

import { cleanWebPacks, earlycavesPayment, indianPhoneDigits, webhookKeyMatches } from './earlycaves.ts';

const packs = [{ amountInr: 70, credits: 10 }];
const paid = (extra: Record<string, unknown> = {}) => ({
  status: 'success',
  utrNo: '412345678901',
  amountPaid: 70,
  phoneNumber: '9876543210',
  email: 'Buyer@Gmail.com',
  name: 'Asha',
  ...extra,
});

describe('Earlycaves webhook', () => {
  it('turns a successful ₹70 payment into 10 credits, keyed by the UTR', () => {
    expect(earlycavesPayment(paid(), packs)).toEqual({
      kind: 'payment',
      reference: '412345678901',
      amountInr: 70,
      credits: 10,
      email: 'buyer@gmail.com',
      phone: '919876543210',
      name: 'Asha',
    });
  });

  it('keeps payments with an unknown amount (no credits) and ignores failures', () => {
    expect(earlycavesPayment(paid({ amountPaid: '99' }), packs)).toMatchObject({ kind: 'payment', credits: null });
    expect(earlycavesPayment(paid({ status: 'failed' }), packs).kind).toBe('ignore');
    expect(earlycavesPayment(paid({ utrNo: '' }), packs).kind).toBe('ignore');
    expect(earlycavesPayment(paid({ amountPaid: 'abc' }), packs).kind).toBe('ignore');
    expect(earlycavesPayment(null, packs).kind).toBe('ignore');
  });

  it('reads Indian mobile numbers in any common form', () => {
    expect(indianPhoneDigits('+91 98765 43210')).toBe('919876543210');
    expect(indianPhoneDigits('09876543210')).toBe('919876543210');
    expect(indianPhoneDigits(9876543210)).toBe('919876543210');
    expect(indianPhoneDigits('12345')).toBeNull();
    expect(earlycavesPayment(paid({ email: 'not-an-email', phoneNumber: '' }), packs)).toMatchObject({ email: null, phone: null });
  });

  it('accepts the webhook key from the URL, a header or the body', () => {
    const secret = 'k'.repeat(32);
    expect(webhookKeyMatches([null, secret], secret)).toBe(true);
    expect(webhookKeyMatches([`Bearer ${secret}`], secret)).toBe(true);
    expect(webhookKeyMatches(['wrong', null], secret)).toBe(false);
    expect(webhookKeyMatches([secret], undefined)).toBe(false);
    expect(webhookKeyMatches(['short'], 'short')).toBe(false); // too short to be a real secret
  });

  it('cleans the web_packs setting', () => {
    expect(cleanWebPacks([{ amountInr: 70, credits: 10 }, { amountInr: -1, credits: 5 }, 'x'])).toEqual([{ amountInr: 70, credits: 10 }]);
    expect(cleanWebPacks(null)).toEqual([]);
  });
});

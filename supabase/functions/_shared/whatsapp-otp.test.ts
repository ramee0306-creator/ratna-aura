import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { indianMobileDigits, parseSendSmsHook, sha256Hex, verifyHookSignature, whatsappOtpMessage } from './whatsapp-otp.ts';

describe('WhatsApp sign-in codes', () => {
  it('accepts only Indian mobile numbers, in any common format', () => {
    expect(indianMobileDigits('+919876543210')).toBe('919876543210');
    expect(indianMobileDigits('919876543210')).toBe('919876543210');
    expect(indianMobileDigits('+91 98765 43210')).toBe('919876543210');
    expect(indianMobileDigits('+15551234567')).toBeNull();
    expect(indianMobileDigits('+915876543210')).toBeNull(); // Indian mobiles start with 6–9
    expect(indianMobileDigits('+9198765')).toBeNull();
    expect(indianMobileDigits(undefined)).toBeNull();
  });

  it('reads the Send SMS hook body', () => {
    expect(parseSendSmsHook({ user: { phone: '919876543210' }, sms: { otp: '123456' } })).toEqual({ phone: '919876543210', otp: '123456' });
    expect(parseSendSmsHook({ user: { phone: '+447700900123' }, sms: { otp: '123456' } })).toHaveProperty('error');
    expect(parseSendSmsHook({ user: { phone: '919876543210' }, sms: { otp: '12ab' } })).toHaveProperty('error');
    expect(parseSendSmsHook(null)).toHaveProperty('error');
  });

  it('builds the authentication-template message with the code in the body and the copy button', () => {
    const msg = whatsappOtpMessage('919876543210', '123456', 'ratna_aura_otp', 'en');
    expect(msg.to).toBe('919876543210');
    expect(msg.template.name).toBe('ratna_aura_otp');
    expect(msg.template.components[0]).toEqual({ type: 'body', parameters: [{ type: 'text', text: '123456' }] });
    expect(msg.template.components[1]).toMatchObject({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: '123456' }],
    });
  });

  it('checks the Standard Webhooks signature from Supabase', async () => {
    const keyBytes = Buffer.from('a-test-hook-secret-0123456789');
    const secret = `v1,whsec_${keyBytes.toString('base64')}`;
    const body = JSON.stringify({ user: { phone: '919876543210' }, sms: { otp: '123456' } });
    const id = 'msg_123';
    const timestamp = '1700000000';
    const sig = createHmac('sha256', keyBytes).update(`${id}.${timestamp}.${body}`).digest('base64');
    const headers = { id, timestamp, signature: `v1,${sig}` };

    expect(await verifyHookSignature(body, headers, secret, 1700000010)).toBe(true);
    expect(await verifyHookSignature(body, { ...headers, signature: `v1,other v1,${sig}` }, secret, 1700000010)).toBe(true);
    expect(await verifyHookSignature(body.replace('123456', '654321'), headers, secret, 1700000010)).toBe(false);
    expect(await verifyHookSignature(body, headers, 'v1,whsec_' + Buffer.from('wrong').toString('base64'), 1700000010)).toBe(false);
    expect(await verifyHookSignature(body, headers, secret, 1700000000 + 3600)).toBe(false); // too old
    expect(await verifyHookSignature(body, { ...headers, signature: null }, secret, 1700000010)).toBe(false);
    expect(await verifyHookSignature(body, headers, undefined, 1700000010)).toBe(false);
  });

  it('hashes numbers for the send limits', async () => {
    expect(await sha256Hex('919876543210')).toMatch(/^[0-9a-f]{64}$/);
  });
});

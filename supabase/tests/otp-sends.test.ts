import type { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';

import { freshDatabase } from './supabase-stub';

const A = 'a'.repeat(64);
const B = 'b'.repeat(64);

async function allow(db: PGlite, hash: string, perDay = 3, perHour = 100): Promise<boolean> {
  await db.exec('set role service_role');
  try {
    return (await db.query<{ ok: boolean }>(`select public.allow_otp_send($1, $2, $3) as ok`, [hash, perDay, perHour])).rows[0].ok;
  } finally {
    await db.exec('reset role');
  }
}

describe('WhatsApp OTP send limits', () => {
  let db: PGlite;
  beforeEach(async () => {
    db = await freshDatabase();
  });

  it('allows a few codes per number per day', async () => {
    expect(await allow(db, A)).toBe(true);
    expect(await allow(db, A)).toBe(true);
    expect(await allow(db, A)).toBe(true);
    expect(await allow(db, A)).toBe(false);
    expect(await allow(db, B)).toBe(true);
  });

  it('has an overall hourly cap, and old sends stop counting', async () => {
    expect(await allow(db, A, 10, 2)).toBe(true);
    expect(await allow(db, B, 10, 2)).toBe(true);
    expect(await allow(db, 'c'.repeat(64), 10, 2)).toBe(false);
    await db.exec(`update public.otp_sends set sent_at = now() - interval '3 days'`);
    expect(await allow(db, 'c'.repeat(64), 10, 2)).toBe(true);
    expect((await db.query<{ n: number }>(`select count(*)::int as n from public.otp_sends`)).rows[0].n).toBe(1);
  });

  it('is only for the server', async () => {
    await db.exec('set role authenticated');
    await expect(db.query(`select public.allow_otp_send($1, 3, 100)`, [A])).rejects.toThrow();
    await expect(db.query(`select * from public.otp_sends`)).rejects.toThrow();
    await db.exec('reset role');
  });
});

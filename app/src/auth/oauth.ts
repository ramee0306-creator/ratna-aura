import { supabase } from '@/lib/supabase';

// Google sign-in sends the phone back to ratnaaura://auth/callback?code=… . Depending on the phone and browser,
// Android delivers that link either to the browser session that AuthProvider waits on, or straight to the app's
// auth/callback screen. Both paths finish the login here, and the same code is exchanged only once.
let lastCode: string | null = null;
let pending: Promise<void> | null = null;

export function finishOAuthSignIn(code: string): Promise<void> {
  if (code === lastCode && pending) return pending;
  lastCode = code;
  pending = (async () => {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return;
    // A second try with a used code fails, but the session from the first one is already there.
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw error;
  })();
  return pending;
}

/** True as soon as a session exists, false after `ms` milliseconds without one. */
export async function waitForSession(ms: number): Promise<boolean> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const { data } = await supabase.auth.getSession();
    if (data.session) return true;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return false;
}

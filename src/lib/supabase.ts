import { createClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

export const isConfigured = Boolean(url && key);

export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-key', {
  auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
});

/** Goed over te typen: geen letters en cijfers die op elkaar lijken. */
export function temporaryPassword(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const max = 256 - (256 % chars.length);
  let out = '';
  while (out.length < 12) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    if (n < max) out += chars[n % chars.length];
  }
  return out.replace(/(.{4})(?=.)/g, '$1-');
}

/**
 * Maakt een account voor iemand anders. Via een losse client met eigen opslagsleutel, want
 * na signUp is die client ingelogd als de nieuwe gebruiker en de beheerder moet ingelogd blijven.
 */
export async function createAccountFor(email: string, password: string): Promise<void> {
  const other = createClient(url, key, {
    auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'commune-new-account' },
  });
  const { data, error } = await other.auth.signUp({ email, password });
  if (error) throw error;
  if (!data.session) throw new Error('account not usable: confirm email is on');
  await other.auth.signOut({ scope: 'local' });
}

export const icsBaseUrl = `${url}/functions/v1/ics`;

export function errorMessage(e: unknown): string {
  if (!e) return 'Onbekende fout';
  if (typeof e === 'string') return e;
  if (typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return 'Onbekende fout';
}

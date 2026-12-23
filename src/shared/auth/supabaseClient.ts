import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const isCloudAuthConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isCloudAuthConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function getCurrentAal(): Promise<'aal1' | 'aal2' | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (!data) return null;
    return data.currentLevel === 'aal2' ? 'aal2' : 'aal1';
  } catch {
    return null;
  }
}

function deleteIndexedDb(name: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve();
      return;
    }
    try {
      const req = window.indexedDB.deleteDatabase(name);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function wipeLocalCaches(): Promise<void> {
  await Promise.all([
    deleteIndexedDb('doclens-workspace-db'),
    deleteIndexedDb('personal-hub-db'),
  ]);

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    } catch {
      // Ignore cache clear failures
    }
  }
}

export async function signOutAndWipeLocalCache(): Promise<void> {
  try {
    if (supabase) {
      await supabase.auth.signOut({ scope: 'local' });
    }
  } finally {
    await wipeLocalCaches();
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('doclens-minimal-reader-v2');
    }
  }
}

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Browser Supabase client (anon key — safe to ship; RLS still applies).
 * `null` when the env vars are missing, so the app can show setup instructions.
 * The service-role key must NEVER be used here.
 */
/**
 * Dev convenience: VITE_AUTH_PER_TAB=true keeps the session in sessionStorage, so each
 * browser tab signs in independently (test customer + pharmacist + driver side by side).
 * Default is localStorage: one session shared by every tab of the browser profile.
 */
const perTab = import.meta.env.VITE_AUTH_PER_TAB === 'true';

export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey, perTab ? { auth: { storage: window.sessionStorage } } : undefined) : null;

export const isLive = supabase !== null;

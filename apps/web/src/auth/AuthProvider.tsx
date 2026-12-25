import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApiRequestError, api, clearSignedImageCache } from '../lib/api';
import { isLive, supabase } from '../lib/supabase';

export type Role = 'customer' | 'pharmacist' | 'driver' | 'admin';

/** Mirror of GET /api/me. The role comes from the server, never from the browser. */
export interface Profile {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** A pharmacist/driver sign-up still waiting for staff approval (the account works as a customer until then). */
  requested_role: 'pharmacist' | 'driver' | null;
  pharmacy: { id: string; name: string; is_verified: boolean } | null;
  /** Customer profile fields (0005); null until saved in the profile panel. */
  phone: string | null;
  address: string | null;
  caregiver_name: string | null;
}

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; profile: Profile }
  | { status: 'error'; message: string };

interface AuthContextValue {
  /** False when Supabase environment variables are missing; the app shows setup instructions. */
  live: boolean;
  state: AuthState;
  /** Applies a server-confirmed profile patch (e.g. after PATCH /me) to the cached copy. */
  updateProfile: (patch: Partial<Profile>) => void;
  /** Resolves to an error message, or null on success (state then updates itself). */
  signIn: (email: string, password: string) => Promise<string | null>;
  /**
   * Creates an account. Pharmacist/driver are only *requests* (see 0004): the account starts as a customer.
   * The password goes straight to Supabase Auth, which stores only a hash;
   * nothing in the app or API ever sees or keeps it. `needsConfirmation` = email must be confirmed first.
   */
  signUp: (
    name: string,
    email: string,
    password: string,
    accountType: Exclude<Role, 'admin'>
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  /** After an 'error' state (e.g. API unreachable). */
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>(isLive ? { status: 'loading' } : { status: 'signedOut' });
  /** Id of the user whose profile is currently loaded (skips redundant reloads). */
  const loadedFor = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    try {
      const { user } = await api<{ user: Profile }>('/me');
      loadedFor.current = userId;
      setState({ status: 'signedIn', profile: user });
    } catch (err) {
      loadedFor.current = null;
      if (err instanceof ApiRequestError && err.status === 401) {
        await supabase?.auth.signOut(); // token no longer valid (user deleted, project switched)
        return;
      }
      setState({
        status: 'error',
        message: err instanceof ApiRequestError ? err.message : "Can't reach the Medisina server. Is the API running?",
      });
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let timerId: number | null = null;
    // Emits INITIAL_SESSION on subscribe, so a reload restores the session without a separate getSession().
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (timerId !== null) window.clearTimeout(timerId);
      // Don't call supabase-js from inside this callback (known deadlock); defer a tick.
      timerId = window.setTimeout(() => {
        timerId = null;
        if (!session) {
          clearSignedImageCache();
          loadedFor.current = null;
          setState({ status: 'signedOut' });
          return;
        }
        if (event === 'TOKEN_REFRESHED') return;
        if (loadedFor.current === session.user.id) return; // SIGNED_IN also re-fires on tab refocus
        setState({ status: 'loading' });
        void loadProfile(session.user.id);
      }, 0);
    });
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      data.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Supabase is not configured (see apps/web/.env.example).';
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string, accountType: Exclude<Role, 'admin'>) => {
    if (!supabase) return { error: 'Supabase is not configured (see apps/web/.env.example).', needsConfirmation: false };
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      // Read by the handle_new_user trigger. `requested_role` is only a request; the role itself can't be chosen here.
      options: {
        data: { name, ...(accountType !== 'customer' && { requested_role: accountType }) },
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) return { error: error.message, needsConfirmation: false };
    // No session = email confirmation is on; a session = signed in already (the auth listener takes over).
    return { error: null, needsConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
    clearSignedImageCache();
    loadedFor.current = null;
    setState({ status: 'signedOut' });
  }, []);

  const retry = useCallback(() => {
    void (async () => {
      const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
      if (!data.session) return setState({ status: 'signedOut' });
      setState({ status: 'loading' });
      await loadProfile(data.session.user.id);
    })();
  }, [loadProfile]);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setState((prev) =>
      prev.status === 'signedIn' ? { ...prev, profile: { ...prev.profile, ...patch } } : prev
    );
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ live: isLive, state, updateProfile, signIn, signUp, signOut, retry }),
    [state, updateProfile, signIn, signUp, signOut, retry]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

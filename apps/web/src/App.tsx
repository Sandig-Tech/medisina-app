import React, { useEffect } from 'react';
import { AuthProvider, useAuth, type Role } from './auth/AuthProvider';
import { CustomerPWA } from './features/customer/CustomerPWA';
import { DriverPWA } from './features/driver/DriverPWA';
import { SignIn } from './features/shared/SignIn';
import { OfflineIndicator } from './features/shared/OfflineIndicator';
import { PharmacistPWA } from './features/pharmacist/PharmacistPWA';
import { PWAInstallButton } from './features/shared/PWAInstallButton';
import { MedisinaProvider } from './store/medisinaStore';
import { motion } from 'motion/react';
import { enterMotion } from './lib/motion';

const ROLE_LABELS: Record<Role, string> = {
  customer: 'Customer',
  pharmacist: 'Pharmacist',
  driver: 'Driver',
  admin: 'Admin',
};

const CenteredMessage: React.FC<{ title: string; children?: React.ReactNode }> = ({ title, children }) => (
  <main className="grid min-h-screen place-items-center bg-surface px-gutter-lg text-center">
    <motion.div {...enterMotion} className="flex max-w-sm flex-col items-center gap-gutter-md">
      <p className="font-display text-headline-md text-on-surface">{title}</p>
      {children}
    </motion.div>
  </main>
);

const outlineButton =
  'min-h-[44px] rounded-md border border-outline-variant px-gutter-lg font-label text-label-lg text-on-surface hover:bg-surface-container-low';

const MedisinaWorkspace: React.FC = () => {
  const auth = useAuth();

  const profile = auth.state.status === 'signedIn' ? auth.state.profile : null;
  const activeRole: Role | null = profile?.role ?? null;
  const logout = () => void auth.signOut();

  // Tab title shows who is signed in, so several test tabs are easy to tell apart.
  useEffect(() => {
    document.title = activeRole ? `${ROLE_LABELS[activeRole]} | Medisina` : 'Medisina';
  }, [activeRole]);

  if (!auth.live) {
    return (
      <CenteredMessage title="Live sign-in is not configured">
        <p className="font-body text-body-md text-on-surface-variant">
          Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in apps/web/.env, configure the API, then restart the app.
        </p>
      </CenteredMessage>
    );
  }
  if (auth.state.status === 'loading') return <CenteredMessage title="Signing you in…" />;
  if (auth.state.status === 'error') {
    return (
      <CenteredMessage title="Something went wrong">
        <p className="font-body text-body-md text-on-surface-variant">{auth.state.message}</p>
        <div className="flex gap-gutter-sm">
          <button type="button" onClick={auth.retry} className={outlineButton}>Try again</button>
          <button type="button" onClick={logout} className={outlineButton}>Sign out</button>
        </div>
      </CenteredMessage>
    );
  }
  if (auth.state.status === 'signedOut') {
    return <SignIn onSignIn={auth.signIn} onSignUp={auth.signUp} />;
  }

  if (activeRole === 'admin') {
    return (
      <CenteredMessage title="No admin workspace yet">
        <p className="font-body text-body-md text-on-surface-variant">
          Signed in as {profile?.email}. Admin accounts can use the API, but the app has no admin screens.
        </p>
        <button type="button" onClick={logout} className={outlineButton}>Sign out</button>
      </CenteredMessage>
    );
  }
  if (!activeRole) return null; // unreachable: every state above is handled

  const pharmacyIssue =
    profile?.role === 'pharmacist' && (!profile.pharmacy || !profile.pharmacy.is_verified)
      ? profile.pharmacy
        ? `${profile.pharmacy.name} is awaiting verification. Pharmacist actions stay blocked until it is verified.`
        : 'This account is not linked to a botica yet. Pharmacist actions stay blocked until it is.'
      : null;

  const pendingRequest =
    profile?.role === 'customer' && profile.requested_role
      ? `Your ${profile.requested_role} account request is pending approval. You're using a customer account until then.`
      : null;
  const banner = pharmacyIssue ?? pendingRequest;

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-gutter-md border-b border-outline-variant bg-surface-container-lowest/95 px-gutter-md backdrop-blur sm:px-gutter-lg">
        <a href="#top" className="font-display text-headline-md text-primary">Medisina</a>
        <div className="flex items-center gap-gutter-sm">
          <span className="hidden rounded-full bg-primary-container px-gutter-md py-gutter-xs font-label text-label-sm text-on-primary-container sm:inline-flex">
            {profile ? `${ROLE_LABELS[activeRole]} · ${profile.name}` : ROLE_LABELS[activeRole]}
          </span>
          <PWAInstallButton />
          <button
            type="button"
            onClick={logout}
            className="min-h-[40px] rounded-md px-gutter-sm font-label text-label-sm text-primary hover:bg-primary-container"
          >
            Sign out
          </button>
        </div>
      </header>

      {banner && (
        <p role="status" className="bg-warning-container px-gutter-md py-gutter-sm text-center font-label text-label-sm text-on-warning-container">
          {banner}
        </p>
      )}

      <main id="top" className="mx-auto max-w-xl px-gutter-sm pb-28 pt-gutter-md sm:px-gutter-lg sm:pt-gutter-lg">
        {activeRole === 'customer' && <CustomerPWA onLogout={logout} />}
        {activeRole === 'pharmacist' && <PharmacistPWA onLogout={logout} />}
        {activeRole === 'driver' && <DriverPWA onLogout={logout} />}
      </main>

      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MedisinaProvider>
        <MedisinaWorkspace />
      </MedisinaProvider>
    </AuthProvider>
  );
}

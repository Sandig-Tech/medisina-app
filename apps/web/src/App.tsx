import React, { useEffect } from 'react';
import {
  AlertTriangle,
  Bike,
  Loader2,
  LogOut,
  Pill,
  ShieldAlert,
  Store,
  UserRound,
} from 'lucide-react';
import { AuthProvider, useAuth, type Role } from './auth/AuthProvider';
import { CustomerPWA } from './features/customer/CustomerPWA';
import { DriverPWA } from './features/driver/DriverPWA';
import { SignIn } from './features/shared/SignIn';
import { OfflineIndicator } from './features/shared/OfflineIndicator';
import { PharmacistPWA } from './features/pharmacist/PharmacistPWA';
import { AdminPWA } from './features/admin/AdminPWA';
import { PWAInstallButton } from './features/shared/PWAInstallButton';
import { MedisinaProvider } from './store/medisinaStore';

const ROLE_LABELS: Record<Role, string> = {
  customer: 'Patient',
  pharmacist: 'Pharmacist',
  driver: 'Rider',
  admin: 'Admin',
};

const ROLE_ICONS = {
  customer: UserRound,
  pharmacist: Store,
  driver: Bike,
  admin: ShieldAlert,
} as const;

const CenteredMessage: React.FC<{
  icon?: React.ReactNode;
  title: string;
  children?: React.ReactNode;
}> = ({ icon, title, children }) => (
  <main className="grid min-h-screen place-items-center bg-surface px-gutter-lg py-section text-center">
    <div className="card-surface flex w-full max-w-sm flex-col items-center gap-gutter-md p-gutter-xl">
      {icon && (
        <div className="grid size-12 place-items-center rounded-full bg-primary-container text-primary">
          {icon}
        </div>
      )}
      <p className="font-display text-headline-md text-on-surface">{title}</p>
      {children}
    </div>
  </main>
);

const outlineButton =
  'inline-flex min-h-[44px] items-center justify-center rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-lg font-label text-label-sm text-on-surface transition-colors hover:bg-surface-container';

const MedisinaWorkspace: React.FC = () => {
  const auth = useAuth();

  const profile = auth.state.status === 'signedIn' ? auth.state.profile : null;
  const activeRole: Role | null = profile?.role ?? null;
  const logout = () => void auth.signOut();

  useEffect(() => {
    document.title = activeRole ? `${ROLE_LABELS[activeRole]} | Medisina` : 'Medisina';
  }, [activeRole]);

  if (!auth.live) {
    return (
      <CenteredMessage
        icon={<AlertTriangle className="size-6" aria-hidden="true" />}
        title="Live sign-in is not configured"
      >
        <p className="font-body text-body-md text-on-surface-variant">
          Set <code className="rounded-sm bg-surface-container px-1 font-mono text-mono-sm">VITE_SUPABASE_URL</code> and{' '}
          <code className="rounded-sm bg-surface-container px-1 font-mono text-mono-sm">VITE_SUPABASE_ANON_KEY</code> in{' '}
          <code className="rounded-sm bg-surface-container px-1 font-mono text-mono-sm">apps/web/.env</code>, configure the API, then restart the app.
        </p>
      </CenteredMessage>
    );
  }
  if (auth.state.status === 'loading') {
    return (
      <CenteredMessage
        icon={<Loader2 className="size-6 animate-spin" aria-hidden="true" />}
        title="Signing you in…"
      >
        <p className="font-body text-body-md text-on-surface-variant">
          Connecting to your Medisina workspace.
        </p>
      </CenteredMessage>
    );
  }
  if (auth.state.status === 'error') {
    return (
      <CenteredMessage
        icon={<AlertTriangle className="size-6 text-error" aria-hidden="true" />}
        title="Something went wrong"
      >
        <p className="font-body text-body-md text-on-surface-variant">{auth.state.message}</p>
        <div className="flex flex-wrap justify-center gap-gutter-sm">
          <button type="button" onClick={auth.retry} className={outlineButton}>Try again</button>
          <button type="button" onClick={logout} className={outlineButton}>Sign out</button>
        </div>
      </CenteredMessage>
    );
  }
  if (auth.state.status === 'signedOut') {
    return <SignIn onSignIn={auth.signIn} onSignUp={auth.signUp} />;
  }

  if (!activeRole) return null;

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

  const RoleIcon = ROLE_ICONS[activeRole];
  const isWideConsole = activeRole === 'pharmacist' || activeRole === 'admin';
  const mainMaxWidth = isWideConsole ? 'max-w-6xl' : 'max-w-2xl';
  const headerMaxWidth = isWideConsole ? 'max-w-6xl' : 'max-w-2xl';

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {/* Single cohesive sticky header shared across all roles */}
      <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-container-lowest/95 backdrop-blur">
        <div className={`mx-auto flex h-14 ${headerMaxWidth} items-center justify-between gap-gutter-md px-gutter-md sm:px-gutter-lg`}>
          <a href="#top" className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-on-primary shadow-[var(--shadow-xs)]">
              <Pill className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-headline-md leading-none text-on-surface">
                Medisina
              </span>
              <span className="mt-0.5 hidden truncate font-body text-xs text-on-surface-variant sm:block">
                {profile?.role === 'pharmacist' && profile.pharmacy?.name
                  ? profile.pharmacy.name
                  : `${ROLE_LABELS[activeRole]} workspace`}
              </span>
            </span>
          </a>

          <div className="flex shrink-0 items-center gap-gutter-sm">
            <span className="hidden items-center gap-1.5 rounded-full border border-primary/15 bg-primary-container px-3 py-1 font-label text-xs font-semibold text-on-primary-container sm:inline-flex">
              <RoleIcon className="size-3.5" aria-hidden="true" />
              <span className="max-w-44 truncate">
                {profile ? `${ROLE_LABELS[activeRole]} · ${profile.name}` : ROLE_LABELS[activeRole]}
              </span>
            </span>
            <PWAInstallButton />
            <button
              type="button"
              onClick={logout}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-transparent px-gutter-sm font-label text-label-sm text-on-surface-variant transition-colors hover:border-outline-variant hover:bg-surface-container hover:text-on-surface"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
              <span className="sr-only sm:hidden">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <OfflineIndicator />

      {banner && (
        <div role="status" className="border-b border-warning/20 bg-warning-container px-gutter-md py-2.5 text-center text-on-warning-container">
          <p className="mx-auto flex max-w-3xl items-center justify-center gap-2 font-label text-label-sm">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>{banner}</span>
          </p>
        </div>
      )}

      <main
        id="top"
        className={`mx-auto ${mainMaxWidth} px-gutter-md pb-32 pt-gutter-md sm:px-gutter-lg sm:pt-gutter-lg ${
          isWideConsole ? 'lg:pb-10' : ''
        }`}
      >
        {activeRole === 'customer' && <CustomerPWA onLogout={logout} />}
        {activeRole === 'pharmacist' && <PharmacistPWA onLogout={logout} />}
        {activeRole === 'driver' && <DriverPWA onLogout={logout} />}
        {activeRole === 'admin' && <AdminPWA adminName={profile?.name} onLogout={logout} />}
      </main>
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

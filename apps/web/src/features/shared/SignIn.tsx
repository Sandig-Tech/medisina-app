import React, { useState } from 'react';
import { motion } from 'motion/react';
import { enterMotion } from '../../lib/motion';

type AccountType = 'customer' | 'pharmacist' | 'driver';

interface LoginProps {
  onSignIn: (email: string, password: string) => Promise<string | null>;
  onSignUp: (
    name: string,
    email: string,
    password: string,
    accountType: AccountType
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
}

const MIN_PASSWORD_LENGTH = 8;

export const SignIn: React.FC<LoginProps> = (props) => {
  const [view, setView] = useState<'signin' | 'register'>('signin');
  const registering = view === 'register';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('customer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchView = (next: 'signin' | 'register') => {
    setView(next);
    setError(null);
    setConfirmError(null);
    setNotice(null);
    setPassword('');
    setConfirm('');
  };

  return (
    <main className="min-h-screen bg-surface flex flex-col">
      <div className="min-h-[35vh] bg-primary text-on-primary flex items-center justify-center px-gutter-lg py-section">
        <div className="text-center">
          <div className="mx-auto mb-gutter-lg grid size-20 place-items-center rounded-3xl bg-white text-primary shadow-lg">
            <span className="material-symbols-outlined text-[42px]" aria-hidden="true">local_pharmacy</span>
          </div>
          <p className="font-label text-label-sm uppercase tracking-[0.18em] text-white/80">Medisina</p>
          <p className="mt-2 font-body text-body-md text-white/85">Local medicine access, made clearer.</p>
        </div>
      </div>

      <motion.section {...enterMotion} className="relative -mt-8 flex-1 rounded-t-[32px] bg-surface-container-lowest px-gutter-lg pb-section pt-section shadow-[0_-8px_32px_rgba(20,35,90,0.08)] sm:mx-auto sm:mt-[-32px] sm:w-full sm:max-w-md sm:rounded-t-[32px] sm:px-section">
        <div className="mx-auto max-w-sm">
          <div className="text-center">
            <h1 className="font-display text-display-md text-on-surface">{registering ? 'Create account' : 'Sign in'}</h1>
            <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">
              {registering
                ? 'Choose your account type.'
                : 'Use your Medisina account.'}
            </p>
          </div>

          <form
            className="mt-gutter-xl flex flex-col gap-gutter-md"
            onSubmit={async (event) => {
              event.preventDefault();
              setError(null);
              setNotice(null);

              if (registering) {
                if (password !== confirm) {
                  setConfirmError('Passwords do not match.');
                  return;
                }
                setBusy(true);
                const result = await props.onSignUp(name.trim(), email.trim(), password, accountType);
                setBusy(false);
                if (result.error) return setError(result.error);
                if (result.needsConfirmation) {
                  switchView('signin');
                  setNotice('Account created. Check your email to confirm it, then sign in.');
                }
                return; // no confirmation needed: signed in already, this screen unmounts
              }

              setBusy(true);
              const message = await props.onSignIn(email.trim(), password);
              setBusy(false); // on success this screen unmounts, so only failures land here
              if (message) setError(message);
            }}
          >
            {registering && (
              <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
                Full name
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={80}
                  autoComplete="name"
                  className="min-h-[52px] rounded-md bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface"
                />
              </label>
            )}
            <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
              Email
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                autoComplete="username"
                className="min-h-[52px] rounded-md bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface"
              />
            </label>
            {registering && (
              <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
                Account type
                <select
                  value={accountType}
                  onChange={(event) => setAccountType(event.target.value as AccountType)}
                  className="min-h-[52px] rounded-md bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface"
                >
                  <option value="customer">Customer</option>
                  <option value="pharmacist">Pharmacist</option>
                  <option value="driver">Driver</option>
                </select>
                {accountType !== 'customer' && (
                  <span className="font-body text-[11px] text-on-surface-variant">
                    Pharmacist and driver accounts need approval. You can use Medisina as a customer until yours is approved.
                  </span>
                )}
              </label>
            )}
            <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
              Password
              <input
                value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                type="password"
                autoComplete={registering ? 'new-password' : 'current-password'}
                minLength={registering ? MIN_PASSWORD_LENGTH : undefined}
                className="min-h-[52px] rounded-md bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface"
              />
            </label>
            {registering && (
              <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
                Confirm password
                <input
                  id="confirm-password"
                  value={confirm}
                  onChange={(event) => {
                    setConfirm(event.target.value);
                    setConfirmError(null);
                  }}
                  required
                  type="password"
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  aria-invalid={confirmError ? true : undefined}
                  aria-describedby={confirmError ? 'confirm-password-error' : 'confirm-password-hint'}
                  className="min-h-[52px] rounded-md bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface"
                />
                {confirmError ? (
                  <span id="confirm-password-error" role="alert" className="font-label text-label-sm text-error">
                    {confirmError}
                  </span>
                ) : (
                  <span id="confirm-password-hint" className="font-body text-[11px] text-on-surface-variant">At least {MIN_PASSWORD_LENGTH} characters.</span>
                )}
              </label>
            )}
            {notice && (
              <p role="status" className="rounded-md bg-primary-container px-gutter-md py-gutter-sm font-label text-label-sm text-on-primary-container">
                {notice}
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-md bg-error-container px-gutter-md py-gutter-sm font-label text-label-sm text-on-error-container">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy} className="mt-gutter-sm min-h-[52px] rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors hover:bg-primary-container hover:text-on-primary-container disabled:opacity-60">
              {registering
                ? busy ? 'Creating account…' : 'Create account'
                : busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="mt-gutter-lg text-center font-body text-label-sm text-on-surface-variant">
            {registering ? 'Already have an account?' : 'New to Medisina?'}{' '}
            <button
              type="button"
              onClick={() => switchView(registering ? 'signin' : 'register')}
              className="font-label text-primary underline underline-offset-2"
            >
              {registering ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </div>
      </motion.section>
    </main>
  );
};

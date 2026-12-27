import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bike,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  IdCard,
  Loader2,
  MailCheck,
  Pill,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserRound,
  WifiOff,
} from 'lucide-react';
import { PartnerStoreModal, type PartnerInquiry } from './PartnerStoreModal';

type AccountType = 'customer' | 'driver';
type AgeClass = 'minor' | 'adult' | 'senior';

interface LoginProps {
  onSignIn: (email: string, password: string) => Promise<string | null>;
  onSignUp: (
    name: string,
    email: string,
    password: string,
    accountType: 'customer' | 'pharmacist' | 'driver'
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  onPartnerInquirySubmitted?: (inquiry: PartnerInquiry) => Promise<void> | void;
}

const MIN_PASSWORD_LENGTH = 8;

const PUBLIC_ACCOUNT_TYPES = [
  {
    id: 'customer' as const,
    label: 'Patient / Customer',
    description: 'Search stock, order & track deliveries',
    icon: UserRound,
  },
  {
    id: 'driver' as const,
    label: 'Delivery Rider',
    description: 'Apply & verify eligibility to deliver',
    icon: Bike,
  },
] as const;

const VALID_ID_TYPES = [
  'PhilSys National ID',
  "Driver's License",
  'Philippine Passport',
  'UMID / SSS ID',
  'Postal ID',
  'Senior Citizen ID (OSCA)',
  'PWD ID',
  "Voter's ID",
  'School / Student ID',
] as const;

const VEHICLE_TYPES = ['Motorcycle', 'E-bike / Scooter', 'Bicycle', 'Car / Van'] as const;

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    title: 'Authorized pharmacy onboarding',
    body: 'Only verified business owners can create pharmacist accounts for their licensed boticas.',
  },
  {
    icon: IdCard,
    title: 'Verified patients & riders',
    body: 'Valid ID checks, age classification, and rider eligibility review keep every handoff safe.',
  },
  {
    icon: WifiOff,
    title: 'Built for local connectivity',
    body: 'Fast, offline-friendly PWA tailored for patients and riders along Sayre Highway, Bukidnon.',
  },
] as const;

interface UploadedFile {
  name: string;
  previewUrl: string;
}

const FileUploadCard: React.FC<{
  label: string;
  hint: string;
  required?: boolean;
  file: UploadedFile | null;
  onSelect: (file: File) => void;
  onRemove: () => void;
}> = ({ label, hint, required, file, onSelect, onRemove }) => (
  <div className="flex flex-col gap-1.5">
    <span className="font-label text-label-sm text-on-surface">
      {label} {required && <span className="text-error">*</span>}
    </span>
    {file ? (
      <div className="flex items-center gap-gutter-sm rounded-lg border border-secondary/40 bg-success-container/35 p-2.5">
        <img
          src={file.previewUrl}
          alt={label}
          className="size-12 shrink-0 rounded-md border border-outline-variant object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate font-label text-label-sm text-on-surface">
            <FileCheck2 className="size-4 shrink-0 text-secondary" aria-hidden="true" />
            <span className="truncate">{file.name}</span>
          </p>
          <p className="font-body text-xs text-on-surface-variant">Attached for verification</p>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className="grid size-11 shrink-0 place-items-center rounded-md border border-outline-variant bg-surface-container-lowest text-error hover:bg-error-container"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>
    ) : (
      <label className="flex min-h-[68px] cursor-pointer items-center gap-gutter-sm rounded-lg border border-dashed border-primary/35 bg-primary-container/25 px-gutter-md py-gutter-sm transition-colors hover:bg-primary-container/45">
        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-container text-primary">
          <UploadCloud className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-label text-label-sm text-on-surface">Upload photo</span>
          <span className="block font-body text-xs text-on-surface-variant">{hint}</span>
        </span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            if (picked && picked.type.startsWith('image/')) {
              onSelect(picked);
            }
            event.target.value = '';
          }}
        />
      </label>
    )}
  </div>
);

export const SignIn: React.FC<LoginProps> = (props) => {
  const [view, setView] = useState<'signin' | 'register'>('signin');
  const registering = view === 'register';
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);

  // Common fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [accountType, setAccountType] = useState<AccountType>('customer');

  // Customer verification fields
  const [ageClass, setAgeClass] = useState<AgeClass>('adult');
  const [isPwd, setIsPwd] = useState(false);
  const [guardianName, setGuardianName] = useState('');
  const [validIdType, setValidIdType] = useState<string>(VALID_ID_TYPES[0]);
  const [validIdFile, setValidIdFile] = useState<UploadedFile | null>(null);

  // Driver eligibility fields
  const [driverOver18, setDriverOver18] = useState(false);
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licenseFile, setLicenseFile] = useState<UploadedFile | null>(null);
  const [vehicleType, setVehicleType] = useState<string>(VEHICLE_TYPES[0]);
  const [plateNumber, setPlateNumber] = useState('');
  const [clearanceFile, setClearanceFile] = useState<UploadedFile | null>(null);

  // Feedback & email verification state
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  const objectUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const setFileSafely = (
    current: UploadedFile | null,
    setter: React.Dispatch<React.SetStateAction<UploadedFile | null>>,
    picked: File
  ) => {
    if (current) {
      URL.revokeObjectURL(current.previewUrl);
      objectUrlsRef.current.delete(current.previewUrl);
    }
    const nextUrl = URL.createObjectURL(picked);
    objectUrlsRef.current.add(nextUrl);
    setter({ name: picked.name, previewUrl: nextUrl });
  };

  const clearFile = (
    current: UploadedFile | null,
    setter: React.Dispatch<React.SetStateAction<UploadedFile | null>>
  ) => {
    if (current) {
      URL.revokeObjectURL(current.previewUrl);
      objectUrlsRef.current.delete(current.previewUrl);
    }
    setter(null);
  };

  const switchView = (next: 'signin' | 'register') => {
    setView(next);
    setError(null);
    setNotice(null);
    setPendingVerificationEmail(null);
    setPassword('');
    setConfirm('');
    setShowPassword(false);
    setShowConfirm(false);
  };

  const driverChecks = [
    driverOver18,
    Boolean(licenseNumber.trim()),
    Boolean(licenseFile),
    Boolean(clearanceFile),
  ];
  const driverPassedCount = driverChecks.filter(Boolean).length;
  const driverEligible = driverPassedCount === driverChecks.length;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (registering) {
      if (!name.trim()) return setError('Please enter your full name.');
      if (!email.trim()) return setError('Please enter a valid email address.');
      if (password !== confirm) return setError('Passwords do not match.');
      if (accountType === 'customer') {
        if (!validIdFile) {
          return setError('Please upload a valid ID photo to create a customer account.');
        }
        if (ageClass === 'minor' && !guardianName.trim()) {
          return setError('Please enter a parent or guardian name for minor accounts.');
        }
      }
      if (accountType === 'driver' && !driverEligible) {
        return setError(
          'Complete all 4 delivery rider eligibility requirements before submitting.'
        );
      }

      setBusy(true);
      try {
        const result = await props.onSignUp(name.trim(), email.trim(), password, accountType);
        if (result.error) return setError(result.error);
        if (result.needsConfirmation) {
          setPendingVerificationEmail(email.trim());
          setResendCooldown(30);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to create account right now.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!email.trim()) return setError('Please enter your email address.');
    setBusy(true);
    try {
      const message = await props.onSignIn(email.trim(), password);
      if (message) setError(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-surface lg:grid lg:grid-cols-[1.02fr_1fr]">
      {/* Brand / Trust Panel — unified botanical green & fresh mint */}
      <aside className="relative overflow-hidden bg-primary px-gutter-lg py-gutter-xl text-on-primary lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-secondary-container/30 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 size-80 rounded-full bg-white/15 blur-2xl"
        />

        <div className="relative flex flex-col items-center text-center lg:items-start lg:text-left">
          <div className="flex items-center gap-3.5">
            <div className="glass-orb grid size-14 place-items-center rounded-full">
              <Pill className="size-7 text-primary" aria-hidden="true" />
            </div>
            <div className="text-left">
              <p className="font-display text-headline-lg leading-none tracking-tight text-white">
                Medisina
              </p>
              <p className="mt-1 font-label text-xs font-medium uppercase tracking-[0.16em] text-white/80">
                Bukidnon Community Health
              </p>
            </div>
          </div>

          <h2 className="mt-gutter-lg hidden max-w-md font-display text-display-md leading-tight text-white lg:block">
            Verified pharmacy stock and safer medicine access, closer to home.
          </h2>
          <p className="mt-gutter-sm max-w-md font-body text-body-md text-white/85">
            Connecting patients, FDA-licensed boticas, and verified local delivery riders.
          </p>
        </div>

        <ul className="relative mt-10 hidden flex-col gap-5 lg:flex">
          {TRUST_POINTS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex items-start gap-3.5">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-white/15 text-white">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-headline text-title-md text-white">{title}</p>
                <p className="mt-0.5 font-body text-body-md text-white/80">{body}</p>
              </div>
            </li>
          ))}
        </ul>

        {/* Partner Store CTA on Desktop Trust Panel */}
        <div className="relative mt-8 hidden rounded-xl border border-white/20 bg-white/10 p-gutter-lg backdrop-blur-sm lg:block">
          <p className="font-headline text-title-md text-white">
            Own a pharmacy or company?
          </p>
          <p className="mt-1 font-body text-label-sm text-white/80">
            Let our team visit your store to verify your license and set up your owner and pharmacist accounts.
          </p>
          <button
            type="button"
            onClick={() => setPartnerModalOpen(true)}
            className="mt-gutter-md inline-flex min-h-[44px] items-center gap-2 rounded-md bg-white px-gutter-md font-label text-label-sm text-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-container"
          >
            <Building2 className="size-4" aria-hidden="true" />
            <span>Partner your botica</span>
          </button>
        </div>
      </aside>

      {/* Auth Form Panel */}
      <section className="relative -mt-4 flex flex-1 flex-col justify-center rounded-t-[24px] bg-surface-container-lowest px-gutter-lg pb-section pt-gutter-xl shadow-[0_-8px_28px_rgba(16,24,40,0.08)] sm:px-section lg:mt-0 lg:rounded-none lg:bg-surface lg:p-10 lg:shadow-none">
        <div className="relative mx-auto w-full max-w-lg overflow-hidden lg:rounded-2xl lg:border lg:border-outline-variant lg:bg-surface-container-lowest lg:p-gutter-xl lg:shadow-[var(--shadow-card)]">
          {/* Animated Top Loading Bar for Login / Sign Up */}
          {busy && (
            <div
              role="progressbar"
              aria-label={registering ? 'Creating account' : 'Signing in'}
              className="absolute inset-x-0 top-0 h-1.5 overflow-hidden bg-primary-container"
            >
              <div className="loading-bar-indicator h-full w-full bg-primary" />
            </div>
          )}

          {pendingVerificationEmail ? (
            /* Email Verification Confirmation Step */
            <div className="animate-fade-up flex flex-col items-center gap-gutter-md py-gutter-md text-center">
              <div className="grid size-16 place-items-center rounded-full bg-primary-container text-primary">
                <MailCheck className="size-8" aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-display text-headline-lg text-on-surface">
                  Verify your email
                </h1>
                <p className="mt-1.5 max-w-sm font-body text-body-md text-on-surface-variant">
                  We sent a verification link to{' '}
                  <strong className="font-semibold text-on-surface">
                    {pendingVerificationEmail}
                  </strong>
                  . Click the link in your inbox before signing in.
                </p>
              </div>

              <ol className="w-full rounded-xl border border-outline-variant bg-surface-container-low p-gutter-md text-left">
                {[
                  { step: '1', label: 'Account details & verification submitted', done: true },
                  { step: '2', label: 'Open your email and click Verify Email', done: false },
                  { step: '3', label: 'Return here and sign in to Medisina', done: false },
                ].map(({ step, label, done }) => (
                  <li key={step} className="flex items-center gap-3 py-1.5">
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-full font-mono text-xs font-semibold ${
                        done
                          ? 'bg-secondary text-on-secondary'
                          : 'bg-surface-container-highest text-on-surface-variant'
                      }`}
                    >
                      {done ? '✓' : step}
                    </span>
                    <span className="font-body text-label-sm text-on-surface">{label}</span>
                  </li>
                ))}
              </ol>

              <div className="flex w-full flex-col gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  disabled={resendCooldown > 0}
                  onClick={() => {
                    setResendCooldown(30);
                    setNotice('Verification link resend requested. Check your spam folder too.');
                  }}
                  className="min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-lowest font-label text-label-md text-primary transition-colors hover:bg-primary-container disabled:opacity-60"
                >
                  {resendCooldown > 0
                    ? `Resend email in ${resendCooldown}s`
                    : 'Resend verification email'}
                </button>
                <button
                  type="button"
                  onClick={() => switchView('signin')}
                  className="min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary transition-colors hover:bg-primary-hover"
                >
                  Back to Sign in
                </button>
              </div>
              {notice && (
                <p role="status" className="font-label text-label-sm text-secondary">
                  {notice}
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="text-center lg:text-left">
                <h1 className="font-display text-headline-lg text-on-surface">
                  {registering ? 'Create account' : 'Welcome back'}
                </h1>
                <p className="mt-1 font-body text-body-md text-on-surface-variant">
                  {registering
                    ? 'Complete verification details to register on Medisina.'
                    : 'Sign in with your verified Medisina account.'}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Authentication view"
                className="mt-gutter-lg grid grid-cols-2 gap-1 rounded-lg border border-outline-variant bg-surface-container p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!registering}
                  onClick={() => switchView('signin')}
                  className={`min-h-[44px] rounded-md font-label text-label-sm transition-colors ${
                    !registering
                      ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-xs)]'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={registering}
                  onClick={() => switchView('register')}
                  className={`min-h-[44px] rounded-md font-label text-label-sm transition-colors ${
                    registering
                      ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-xs)]'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Create account
                </button>
              </div>

              <form className="mt-gutter-lg flex flex-col gap-gutter-md" onSubmit={handleSubmit}>
                {registering && (
                  <>
                    {/* Account Type: Customer & Rider only (Pharmacist removed per business-owner rule) */}
                    <fieldset className="flex flex-col gap-2">
                      <legend className="font-label text-label-sm text-on-surface">
                        Account type
                      </legend>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {PUBLIC_ACCOUNT_TYPES.map(({ id, label, description, icon: Icon }) => {
                          const selected = accountType === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => {
                                setAccountType(id);
                                setError(null);
                              }}
                              className={`flex min-h-[76px] items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                                selected
                                  ? 'border-primary bg-primary-container text-on-primary-container shadow-[var(--shadow-xs)]'
                                  : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                              }`}
                            >
                              <span
                                className={`grid size-10 shrink-0 place-items-center rounded-md ${
                                  selected
                                    ? 'bg-primary text-on-primary'
                                    : 'bg-surface-container-lowest text-primary'
                                }`}
                              >
                                <Icon className="size-5" aria-hidden="true" />
                              </span>
                              <span className="min-w-0">
                                <span className="block font-label text-label-sm leading-tight">
                                  {label}
                                </span>
                                <span className="mt-0.5 block font-body text-xs leading-snug text-on-surface-variant">
                                  {description}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <label className="flex flex-col gap-1.5 font-label text-label-sm text-on-surface">
                      Full name *
                      <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        required
                        maxLength={80}
                        autoComplete="name"
                        placeholder="Juan Dela Cruz"
                        className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-body text-body-md text-on-surface transition-colors focus:border-primary"
                      />
                    </label>
                  </>
                )}

                <label className="flex flex-col gap-1.5 font-label text-label-sm text-on-surface">
                  Email address {registering && '*'}
                  <input
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    type="email"
                    autoComplete="username"
                    placeholder="you@example.com"
                    className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-body text-body-md text-on-surface transition-colors focus:border-primary"
                  />
                  {registering && (
                    <span className="font-body text-xs text-on-surface-variant">
                      We&apos;ll send an email verification link to activate your account.
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5 font-label text-label-sm text-on-surface">
                  Password {registering && '*'}
                  <div className="relative flex items-center">
                    <input
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={registering ? 'new-password' : 'current-password'}
                      minLength={registering ? MIN_PASSWORD_LENGTH : undefined}
                      placeholder={registering ? 'Minimum 8 characters' : 'Enter your password'}
                      className="min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-gutter-md pr-12 font-body text-body-md text-on-surface transition-colors focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute right-1 grid size-11 place-items-center rounded-md text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                    >
                      {showPassword ? (
                        <EyeOff className="size-5" aria-hidden="true" />
                      ) : (
                        <Eye className="size-5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </label>

                {registering && (
                  <label className="flex flex-col gap-1.5 font-label text-label-sm text-on-surface">
                    Confirm password *
                    <div className="relative flex items-center">
                      <input
                        value={confirm}
                        onChange={(event) => setConfirm(event.target.value)}
                        required
                        type={showConfirm ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={MIN_PASSWORD_LENGTH}
                        placeholder="Re-enter your password"
                        className="min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-gutter-md pr-12 font-body text-body-md text-on-surface transition-colors focus:border-primary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((prev) => !prev)}
                        aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                        aria-pressed={showConfirm}
                        className="absolute right-1 grid size-11 place-items-center rounded-md text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                      >
                        {showConfirm ? (
                          <EyeOff className="size-5" aria-hidden="true" />
                        ) : (
                          <Eye className="size-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </label>
                )}

                {/* Customer: Age Classification + Required Valid ID */}
                {registering && accountType === 'customer' && (
                  <div className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-low/70 p-gutter-md">
                    <div className="flex items-center gap-2 border-b border-outline-variant pb-2">
                      <IdCard className="size-4 text-primary" aria-hidden="true" />
                      <h2 className="font-headline text-label-md text-on-surface">
                        Identity &amp; age verification
                      </h2>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="font-label text-label-sm text-on-surface">
                        Age classification *
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          ['minor', 'Minor', 'Under 18'],
                          ['adult', 'Adult', '18–59 yrs'],
                          ['senior', 'Senior', '60+ yrs'],
                        ] as const).map(([value, title, sub]) => {
                          const active = ageClass === value;
                          return (
                            <button
                              key={value}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setAgeClass(value)}
                              className={`flex min-h-[56px] flex-col items-center justify-center rounded-md border px-2 py-1.5 text-center transition-colors ${
                                active
                                  ? 'border-primary bg-primary text-on-primary'
                                  : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container'
                              }`}
                            >
                              <span className="font-label text-xs font-semibold">{title}</span>
                              <span
                                className={`font-body text-xs ${
                                  active ? 'text-white/85' : 'text-on-surface-variant'
                                }`}
                              >
                                {sub}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {ageClass === 'senior' && (
                        <p className="rounded-md bg-success-container px-gutter-sm py-2 font-body text-xs text-on-success-container">
                          Senior Citizens qualify for the 20% discount estimate once verified with a valid Senior ID.
                        </p>
                      )}

                      {ageClass === 'minor' && (
                        <label className="mt-1 flex flex-col gap-1 font-label text-label-sm text-on-surface">
                          Parent / Guardian full name *
                          <input
                            required
                            value={guardianName}
                            onChange={(e) => setGuardianName(e.target.value)}
                            placeholder="Required for users under 18"
                            className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-body text-body-md text-on-surface focus:border-primary"
                          />
                        </label>
                      )}

                      <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 px-1">
                        <input
                          type="checkbox"
                          checked={isPwd}
                          onChange={(e) => setIsPwd(e.target.checked)}
                          className="size-4 accent-primary"
                        />
                        <span className="font-body text-label-sm text-on-surface">
                          Person with Disability (PWD) — eligible for discount verification
                        </span>
                      </label>
                    </div>

                    <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
                      Valid ID type *
                      <select
                        value={validIdType}
                        onChange={(e) => setValidIdType(e.target.value)}
                        className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-body text-body-md text-on-surface focus:border-primary"
                      >
                        {VALID_ID_TYPES.map((type) => (
                          <option key={type}>{type}</option>
                        ))}
                      </select>
                    </label>

                    <FileUploadCard
                      label="Valid ID photo (front)"
                      hint="Clear photo — JPEG or PNG, kept private (RA 10173)"
                      required
                      file={validIdFile}
                      onSelect={(file) => setFileSafely(validIdFile, setValidIdFile, file)}
                      onRemove={() => clearFile(validIdFile, setValidIdFile)}
                    />
                  </div>
                )}

                {/* Delivery Rider: Eligibility Verification */}
                {registering && accountType === 'driver' && (
                  <div className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-low/70 p-gutter-md">
                    <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-2">
                      <span className="flex items-center gap-2 font-headline text-label-md text-on-surface">
                        <Bike className="size-4 text-primary" aria-hidden="true" />
                        <span>Driver eligibility check</span>
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                          driverEligible
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {driverEligible
                          ? 'Ready'
                          : `${driverPassedCount}/${driverChecks.length} met`}
                      </span>
                    </div>

                    <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-sm">
                      <input
                        type="checkbox"
                        checked={driverOver18}
                        onChange={(e) => setDriverOver18(e.target.checked)}
                        className="mt-0.5 size-4 shrink-0 accent-primary"
                      />
                      <span className="font-body text-label-sm text-on-surface">
                        I confirm I am at least 18 years old and legally eligible to deliver medicines locally.
                      </span>
                    </label>

                    <div className="grid gap-gutter-sm sm:grid-cols-2">
                      <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
                        Driver&apos;s license # *
                        <input
                          required
                          value={licenseNumber}
                          onChange={(e) => setLicenseNumber(e.target.value)}
                          placeholder="e.g. K01-23-456789"
                          className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-mono text-mono-sm text-on-surface focus:border-primary"
                        />
                      </label>

                      <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
                        Vehicle type *
                        <select
                          value={vehicleType}
                          onChange={(e) => setVehicleType(e.target.value)}
                          className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-body text-body-md text-on-surface focus:border-primary"
                        >
                          {VEHICLE_TYPES.map((vehicle) => (
                            <option key={vehicle}>{vehicle}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {vehicleType !== 'Bicycle' && (
                      <label className="flex flex-col gap-1 font-label text-label-sm text-on-surface">
                        Plate number (optional)
                        <input
                          value={plateNumber}
                          onChange={(e) => setPlateNumber(e.target.value)}
                          placeholder="e.g. 123-ABC"
                          className="min-h-[46px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-mono text-mono-sm text-on-surface focus:border-primary"
                        />
                      </label>
                    )}

                    <FileUploadCard
                      label="Driver's license photo"
                      hint="Front side showing name & expiration"
                      required
                      file={licenseFile}
                      onSelect={(file) => setFileSafely(licenseFile, setLicenseFile, file)}
                      onRemove={() => clearFile(licenseFile, setLicenseFile)}
                    />

                    <FileUploadCard
                      label="NBI / Police / Barangay clearance"
                      hint="Required for rider background verification"
                      required
                      file={clearanceFile}
                      onSelect={(file) => setFileSafely(clearanceFile, setClearanceFile, file)}
                      onRemove={() => clearFile(clearanceFile, setClearanceFile)}
                    />

                    <p className="font-body text-xs text-on-surface-variant">
                      Your rider application stays pending review. You can use Medisina as a patient until approved.
                    </p>
                  </div>
                )}

                {notice && (
                  <p
                    role="status"
                    className="flex items-start gap-2 rounded-md border border-primary/20 bg-primary-container px-gutter-md py-gutter-sm font-label text-label-sm text-on-primary-container"
                  >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{notice}</span>
                  </p>
                )}

                {error && (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-error/20 bg-error-container px-gutter-md py-gutter-sm font-label text-label-sm text-on-error-container"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="mt-gutter-xs inline-flex min-h-[50px] items-center justify-center gap-2 rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover disabled:opacity-70"
                >
                  {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {registering
                      ? busy
                        ? 'Submitting & verifying…'
                        : 'Create account & send verification email'
                      : busy
                        ? 'Signing you in…'
                        : 'Sign in'}
                  </span>
                </button>
              </form>

              {/* Pharmacy / Company Onboarding CTA */}
              <div className="mt-gutter-lg flex flex-col gap-2 rounded-xl border border-outline-variant bg-surface-container-low p-gutter-md sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-label text-label-sm text-on-surface">
                    Pharmacy or business owner?
                  </p>
                  <p className="font-body text-xs text-on-surface-variant">
                    Pharmacist accounts are created by authorized store owners after our visit.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPartnerModalOpen(true)}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-md border border-primary/30 bg-surface-container-lowest px-gutter-md font-label text-label-sm text-primary transition-colors hover:bg-primary-container whitespace-nowrap"
                >
                  <Building2 className="size-4" aria-hidden="true" />
                  <span>Contact us</span>
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      <PartnerStoreModal
        open={partnerModalOpen}
        onClose={() => setPartnerModalOpen(false)}
        onSubmitInquiry={props.onPartnerInquirySubmitted}
      />
    </main>
  );
};

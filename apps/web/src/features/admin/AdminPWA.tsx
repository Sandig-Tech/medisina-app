import React, { useMemo, useState } from 'react';
import {
  Bike,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  History,
  IdCard,
  LayoutDashboard,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { BottomNavigation } from '../shared/BottomNavigation';
import { EmptyState } from '../shared/EmptyState';
import { StatusBadge } from '../shared/StatusBadge';
import { Toast } from '../shared/Toast';

export type AdminTab = 'overview' | 'customers' | 'riders' | 'businesses' | 'audit';
export type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'scheduled';

export interface CustomerVerificationItem {
  id: string;
  name: string;
  email: string;
  ageClass: 'minor' | 'adult' | 'senior';
  isPwd: boolean;
  guardianName?: string;
  idType: string;
  idFileName: string;
  submittedAt: number;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
}

export interface RiderVerificationItem {
  id: string;
  name: string;
  email: string;
  over18Confirmed: boolean;
  licenseNumber: string;
  licenseFileName: string;
  clearanceFileName: string;
  vehicleType: string;
  plateNumber?: string;
  submittedAt: number;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
}

export interface BusinessVerificationItem {
  id: string;
  reference: string;
  businessName: string;
  ownerName: string;
  email: string;
  phone: string;
  municipality: string;
  address: string;
  ltoStatus: string;
  ltoNumber?: string;
  branches: string;
  notes?: string;
  submittedAt: number;
  status: VerificationStatus;
}

export interface AdminAuditEntry {
  id: string;
  timestamp: number;
  actor: string;
  action: string;
  target: string;
  tone: 'success' | 'error' | 'primary' | 'warning';
}

interface AdminPWAProps {
  adminName?: string;
  customers?: CustomerVerificationItem[];
  riders?: RiderVerificationItem[];
  businesses?: BusinessVerificationItem[];
  auditLog?: AdminAuditEntry[];
  onApproveCustomer?: (id: string) => void;
  onRejectCustomer?: (id: string, reason: string) => void;
  onApproveRider?: (id: string) => void;
  onRejectRider?: (id: string, reason: string) => void;
  onScheduleBusiness?: (id: string) => void;
  onApproveBusiness?: (id: string) => void;
  onRejectBusiness?: (id: string) => void;
  onLogout?: () => void;
}

const CUSTOMER_REJECTION_REASONS = [
  'Blurry or unreadable ID photo',
  'ID does not match account name',
  'Expired ID document',
] as const;

const RIDER_REJECTION_REASONS = [
  'License photo unreadable or expired',
  'Missing / unclear clearance document',
  'Incomplete eligibility requirements',
] as const;

const AGE_LABEL: Record<CustomerVerificationItem['ageClass'], string> = {
  minor: 'Minor (<18)',
  adult: 'Adult (18–59)',
  senior: 'Senior (60+)',
};

const formatDateTime = (ts: number) =>
  new Date(ts).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/**
 * Admin Verification Console — centralized review for:
 * Customer Valid IDs & age classification, Rider eligibility checks,
 * Business/Botica partner onboarding visits, and RA 10173 audit trail.
 * Starts empty in production until wired to admin API endpoints.
 */
export const AdminPWA: React.FC<AdminPWAProps> = ({
  adminName = 'Admin Staff',
  customers = [],
  riders = [],
  businesses = [],
  auditLog = [],
  onApproveCustomer,
  onRejectCustomer,
  onApproveRider,
  onRejectRider,
  onScheduleBusiness,
  onApproveBusiness,
  onRejectBusiness,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [query, setQuery] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2600);
  };

  const pendingCustomers = useMemo(
    () => customers.filter((c) => c.status === 'pending').length,
    [customers]
  );
  const pendingRiders = useMemo(
    () => riders.filter((r) => r.status === 'pending').length,
    [riders]
  );
  const pendingBusinesses = useMemo(
    () => businesses.filter((b) => b.status === 'pending' || b.status === 'scheduled').length,
    [businesses]
  );
  const totalPending = pendingCustomers + pendingRiders + pendingBusinesses;

  const q = query.trim().toLowerCase();
  const filteredCustomers = customers.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.idType.toLowerCase().includes(q)
  );
  const filteredRiders = riders.filter(
    (r) =>
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.licenseNumber.toLowerCase().includes(q) ||
      r.vehicleType.toLowerCase().includes(q)
  );
  const filteredBusinesses = businesses.filter(
    (b) =>
      !q ||
      b.businessName.toLowerCase().includes(q) ||
      b.ownerName.toLowerCase().includes(q) ||
      b.municipality.toLowerCase().includes(q) ||
      b.reference.toLowerCase().includes(q)
  );

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, badge: undefined },
    { id: 'customers', label: 'Customers', icon: IdCard, badge: pendingCustomers },
    { id: 'riders', label: 'Riders', icon: Bike, badge: pendingRiders },
    { id: 'businesses', label: 'Businesses', icon: Building2, badge: pendingBusinesses },
    { id: 'audit', label: 'Audit Log', icon: History, badge: undefined },
  ] as const;

  const isProductionEmpty =
    customers.length === 0 &&
    riders.length === 0 &&
    businesses.length === 0 &&
    auditLog.length === 0;

  return (
    <section aria-label="Admin Verification Console" className="flex flex-col gap-gutter-lg lg:flex-row lg:items-start">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest p-3 shadow-[var(--shadow-card)] lg:sticky lg:top-[76px] lg:flex">
        <p className="px-3 pb-1 pt-1 font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Verification Center
        </p>
        {navItems.map(({ id, label, icon: Icon, badge }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                setActiveTab(id);
                setRejectingId(null);
              }}
              className={`flex min-h-[46px] items-center justify-between rounded-lg px-3 font-label text-label-sm transition-colors ${
                active
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </span>
              {badge !== undefined && badge > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1.5 font-mono text-xs font-semibold text-on-error tabular-nums">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col gap-gutter-lg">
        {/* Header Bar */}
        <header className="card-surface flex flex-wrap items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
          <div className="flex min-w-0 items-center gap-gutter-sm">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-on-primary">
              <ShieldCheck className="size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-display text-headline-md text-on-surface">
                Admin Verification Panel
              </h1>
              <p className="truncate font-body text-label-sm text-on-surface-variant">
                Signed in as {adminName} · Review IDs, riders &amp; partner stores
              </p>
            </div>
          </div>
          <StatusBadge tone={totalPending > 0 ? 'warning' : 'success'} icon={ClipboardCheck}>
            {totalPending > 0 ? `${totalPending} pending review` : 'All caught up'}
          </StatusBadge>
        </header>

        {/* Search bar on list tabs */}
        {(activeTab === 'customers' || activeTab === 'riders' || activeTab === 'businesses') && (
          <div className="card-surface p-gutter-md">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3.5 size-5 text-outline" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Search ${activeTab}…`}
                aria-label={`Search ${activeTab}`}
                className="min-h-[48px] w-full rounded-full border border-outline-variant bg-surface-container-low pl-11 pr-12 font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-1 grid size-11 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="flex flex-col gap-gutter-lg">
            {isProductionEmpty && (
              <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary-container/45 px-gutter-md py-gutter-md text-on-primary-container">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <p className="font-body text-label-sm">
                  Verification queues load automatically once your backend admin endpoints (<code className="rounded-sm bg-surface-container-lowest px-1 font-mono text-xs">/admin/*</code>) are connected.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
              {[
                {
                  label: 'Customer IDs pending',
                  count: pendingCustomers,
                  total: customers.length,
                  icon: IdCard,
                  tab: 'customers' as const,
                  tone: 'bg-primary-container text-primary',
                },
                {
                  label: 'Rider checks pending',
                  count: pendingRiders,
                  total: riders.length,
                  icon: Bike,
                  tab: 'riders' as const,
                  tone: 'bg-warning-container text-warning',
                },
                {
                  label: 'Partner stores pending',
                  count: pendingBusinesses,
                  total: businesses.length,
                  icon: Building2,
                  tab: 'businesses' as const,
                  tone: 'bg-success-container text-secondary',
                },
              ].map(({ label, count, total, icon: Icon, tab, tone }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className="card-surface flex flex-col gap-gutter-sm p-gutter-lg text-left transition-colors hover:border-primary/40 hover:bg-surface-container-low"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`grid size-10 place-items-center rounded-lg ${tone}`}>
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-body text-xs text-on-surface-variant tabular-nums">
                      {total} total
                    </span>
                  </div>
                  <p className="font-display text-display-md text-on-surface tabular-nums">
                    {count}
                  </p>
                  <p className="font-label text-label-sm text-on-surface-variant">{label}</p>
                </button>
              ))}
            </div>

            <section className="card-surface p-gutter-lg">
              <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-gutter-sm">
                <h2 className="font-headline text-title-md text-on-surface">
                  Recent verification activity
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('audit')}
                  className="min-h-[44px] font-label text-label-sm text-primary hover:underline"
                >
                  View all
                </button>
              </div>
              {auditLog.length === 0 ? (
                <p className="py-gutter-lg text-center font-body text-body-md text-on-surface-variant">
                  Actions you take on customers, riders, and partner stores appear here.
                </p>
              ) : (
                <ul className="mt-gutter-sm flex flex-col divide-y divide-outline-variant">
                  {auditLog.slice(0, 5).map((entry) => (
                    <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="min-w-0">
                        <p className="font-label text-label-sm text-on-surface">
                          {entry.action}: <span className="font-normal">{entry.target}</span>
                        </p>
                        <p className="font-body text-xs text-on-surface-variant">
                          {entry.actor} · {formatDateTime(entry.timestamp)}
                        </p>
                      </div>
                      <StatusBadge tone={entry.tone}>
                        {entry.tone === 'success'
                          ? 'Approved'
                          : entry.tone === 'error'
                            ? 'Declined'
                            : 'Logged'}
                      </StatusBadge>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* CUSTOMERS ID & AGE VERIFICATION TAB */}
        {activeTab === 'customers' && (
          <div className="flex flex-col gap-gutter-md">
            {filteredCustomers.length === 0 ? (
              <EmptyState
                icon={IdCard}
                title="No customer ID requests"
                description="New patient sign-ups with Valid ID and age classification appear here for review."
              />
            ) : (
              filteredCustomers.map((customer) => (
                <article key={customer.id} className="card-surface flex flex-col gap-gutter-md p-gutter-lg">
                  <header className="flex flex-wrap items-start justify-between gap-gutter-sm">
                    <div className="min-w-0">
                      <h2 className="font-headline text-title-md text-on-surface">
                        {customer.name}
                      </h2>
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {customer.email} · {formatDateTime(customer.submittedAt)}
                      </p>
                    </div>
                    <StatusBadge
                      tone={
                        customer.status === 'approved'
                          ? 'success'
                          : customer.status === 'rejected'
                            ? 'error'
                            : 'warning'
                      }
                    >
                      {customer.status === 'approved'
                        ? 'Verified'
                        : customer.status === 'rejected'
                          ? 'Rejected'
                          : 'Pending'}
                    </StatusBadge>
                  </header>

                  <dl className="grid grid-cols-1 gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md sm:grid-cols-2">
                    <div>
                      <dt className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        Age classification
                      </dt>
                      <dd className="mt-0.5 font-body text-body-md text-on-surface">
                        {AGE_LABEL[customer.ageClass]}
                        {customer.isPwd ? ' · PWD' : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        Valid ID submitted
                      </dt>
                      <dd className="mt-0.5 font-body text-body-md text-on-surface">
                        {customer.idType} ({customer.idFileName})
                      </dd>
                    </div>
                    {customer.guardianName && (
                      <div className="sm:col-span-2">
                        <dt className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                          Parent / Guardian
                        </dt>
                        <dd className="mt-0.5 font-body text-body-md text-on-surface">
                          {customer.guardianName}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {customer.status === 'rejected' && customer.rejectionReason && (
                    <p className="rounded-md bg-error-container px-gutter-md py-2 font-label text-label-sm text-on-error-container">
                      Reason: {customer.rejectionReason}
                    </p>
                  )}

                  {customer.status === 'pending' && (
                    <div className="flex flex-col gap-2">
                      <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => {
                            onApproveCustomer?.(customer.id);
                            notify(`${customer.name} verified!`);
                          }}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-secondary font-label text-label-md text-on-secondary hover:bg-secondary-hover"
                        >
                          <CheckCircle2 className="size-4" aria-hidden="true" />
                          <span>Approve &amp; Verify ID</span>
                        </button>
                        <button
                          type="button"
                          aria-expanded={rejectingId === customer.id}
                          onClick={() =>
                            setRejectingId((cur) => (cur === customer.id ? null : customer.id))
                          }
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-error/30 bg-error-container font-label text-label-md text-on-error-container hover:bg-error hover:text-on-error"
                        >
                          <XCircle className="size-4" aria-hidden="true" />
                          <span>Reject / Re-upload</span>
                        </button>
                      </div>
                      {rejectingId === customer.id && (
                        <div className="flex flex-col gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low p-gutter-sm">
                          {CUSTOMER_REJECTION_REASONS.map((reason) => (
                            <button
                              key={reason}
                              type="button"
                              onClick={() => {
                                onRejectCustomer?.(customer.id, reason);
                                setRejectingId(null);
                                notify(`Rejected ${customer.name}: ${reason}`);
                              }}
                              className="min-h-[44px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md text-left font-label text-label-sm text-on-error-container hover:bg-error-container"
                            >
                              {reason}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}

        {/* RIDERS ELIGIBILITY VERIFICATION TAB */}
        {activeTab === 'riders' && (
          <div className="flex flex-col gap-gutter-md">
            {filteredRiders.length === 0 ? (
              <EmptyState
                icon={Bike}
                title="No rider applications"
                description="Delivery rider applicants and eligibility documents appear here for approval."
              />
            ) : (
              filteredRiders.map((rider) => (
                <article key={rider.id} className="card-surface flex flex-col gap-gutter-md p-gutter-lg">
                  <header className="flex flex-wrap items-start justify-between gap-gutter-sm">
                    <div className="min-w-0">
                      <h2 className="font-headline text-title-md text-on-surface">{rider.name}</h2>
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {rider.email} · {rider.vehicleType}
                        {rider.plateNumber ? ` (${rider.plateNumber})` : ''}
                      </p>
                    </div>
                    <StatusBadge
                      tone={
                        rider.status === 'approved'
                          ? 'success'
                          : rider.status === 'rejected'
                            ? 'error'
                            : 'warning'
                      }
                    >
                      {rider.status === 'approved'
                        ? 'Approved Rider'
                        : rider.status === 'rejected'
                          ? 'Declined'
                          : 'Pending Check'}
                    </StatusBadge>
                  </header>

                  <ul className="grid grid-cols-1 gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md sm:grid-cols-2">
                    <li className="flex items-center gap-2 font-body text-label-sm text-on-surface">
                      <CheckCircle2 className={`size-4 shrink-0 ${rider.over18Confirmed ? 'text-secondary' : 'text-error'}`} aria-hidden="true" />
                      <span>18+ age eligibility confirmed</span>
                    </li>
                    <li className="flex items-center gap-2 font-body text-label-sm text-on-surface">
                      <CheckCircle2 className="size-4 shrink-0 text-secondary" aria-hidden="true" />
                      <span className="font-mono text-mono-sm">License: {rider.licenseNumber}</span>
                    </li>
                    <li className="flex items-center gap-2 font-body text-label-sm text-on-surface">
                      <CheckCircle2 className="size-4 shrink-0 text-secondary" aria-hidden="true" />
                      <span className="truncate">ID photo: {rider.licenseFileName}</span>
                    </li>
                    <li className="flex items-center gap-2 font-body text-label-sm text-on-surface">
                      <CheckCircle2 className="size-4 shrink-0 text-secondary" aria-hidden="true" />
                      <span className="truncate">Clearance: {rider.clearanceFileName}</span>
                    </li>
                  </ul>

                  {rider.status === 'rejected' && rider.rejectionReason && (
                    <p className="rounded-md bg-error-container px-gutter-md py-2 font-label text-label-sm text-on-error-container">
                      Reason: {rider.rejectionReason}
                    </p>
                  )}

                  {rider.status === 'pending' && (
                    <div className="flex flex-col gap-2">
                      <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => {
                            onApproveRider?.(rider.id);
                            notify(`${rider.name} approved as delivery rider!`);
                          }}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-secondary font-label text-label-md text-on-secondary hover:bg-secondary-hover"
                        >
                          <CheckCircle2 className="size-4" aria-hidden="true" />
                          <span>Approve Rider</span>
                        </button>
                        <button
                          type="button"
                          aria-expanded={rejectingId === rider.id}
                          onClick={() =>
                            setRejectingId((cur) => (cur === rider.id ? null : rider.id))
                          }
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-error/30 bg-error-container font-label text-label-md text-on-error-container hover:bg-error hover:text-on-error"
                        >
                          <XCircle className="size-4" aria-hidden="true" />
                          <span>Decline</span>
                        </button>
                      </div>
                      {rejectingId === rider.id && (
                        <div className="flex flex-col gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low p-gutter-sm">
                          {RIDER_REJECTION_REASONS.map((reason) => (
                            <button
                              key={reason}
                              type="button"
                              onClick={() => {
                                onRejectRider?.(rider.id, reason);
                                setRejectingId(null);
                                notify(`Declined ${rider.name}: ${reason}`);
                              }}
                              className="min-h-[44px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md text-left font-label text-label-sm text-on-error-container hover:bg-error-container"
                            >
                              {reason}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}

        {/* BUSINESS / BOTICA PARTNER VERIFICATION TAB */}
        {activeTab === 'businesses' && (
          <div className="flex flex-col gap-gutter-md">
            {filteredBusinesses.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No partner store inquiries"
                description="Pharmacy and company visit requests submitted from Sign In appear here."
              />
            ) : (
              filteredBusinesses.map((biz) => (
                <article key={biz.id} className="card-surface flex flex-col gap-gutter-md p-gutter-lg">
                  <header className="flex flex-wrap items-start justify-between gap-gutter-sm">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-headline text-title-md text-on-surface">
                          {biz.businessName}
                        </h2>
                        <span className="font-mono text-mono-sm text-primary">
                          {biz.reference}
                        </span>
                      </div>
                      <p className="mt-0.5 font-body text-label-sm text-on-surface-variant">
                        Owner / Contact: <strong className="text-on-surface">{biz.ownerName}</strong> · {biz.branches}{' '}
                        {biz.branches === '1' ? 'branch' : 'branches'}
                      </p>
                    </div>
                    <StatusBadge
                      tone={
                        biz.status === 'approved'
                          ? 'success'
                          : biz.status === 'rejected'
                            ? 'error'
                            : biz.status === 'scheduled'
                              ? 'primary'
                              : 'warning'
                      }
                      icon={biz.status === 'scheduled' ? CalendarClock : undefined}
                    >
                      {biz.status === 'approved'
                        ? 'Verified Partner'
                        : biz.status === 'rejected'
                          ? 'Declined'
                          : biz.status === 'scheduled'
                            ? 'Visit Scheduled'
                            : 'Needs Visit'}
                    </StatusBadge>
                  </header>

                  <dl className="grid grid-cols-1 gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md sm:grid-cols-2">
                    <div>
                      <dt className="flex items-center gap-1 font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        <MapPin className="size-3.5" aria-hidden="true" />
                        Location
                      </dt>
                      <dd className="mt-0.5 font-body text-label-sm text-on-surface">
                        {biz.address}, {biz.municipality}
                      </dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1 font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        <Phone className="size-3.5" aria-hidden="true" />
                        Contact
                      </dt>
                      <dd className="mt-0.5 font-mono text-mono-sm text-on-surface">
                        {biz.phone} · {biz.email}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        FDA LTO Status
                      </dt>
                      <dd className="mt-0.5 font-body text-label-sm text-on-surface">
                        {biz.ltoStatus}
                        {biz.ltoNumber ? ` (${biz.ltoNumber})` : ''}
                      </dd>
                    </div>
                    {biz.notes && (
                      <div>
                        <dt className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                          Preferred schedule / notes
                        </dt>
                        <dd className="mt-0.5 font-body text-label-sm text-on-surface">
                          {biz.notes}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {(biz.status === 'pending' || biz.status === 'scheduled') && (
                    <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-3">
                      {biz.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => {
                            onScheduleBusiness?.(biz.id);
                            notify(`Visit scheduled for ${biz.businessName}`);
                          }}
                          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary-container px-gutter-md font-label text-label-sm text-primary hover:bg-primary hover:text-on-primary"
                        >
                          <CalendarClock className="size-4" aria-hidden="true" />
                          <span>Schedule Visit</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onApproveBusiness?.(biz.id);
                          notify(`${biz.businessName} verified! Owner can now add pharmacists.`);
                        }}
                        className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg bg-secondary px-gutter-md font-label text-label-sm text-on-secondary hover:bg-secondary-hover ${
                          biz.status === 'scheduled' ? 'sm:col-span-2' : ''
                        }`}
                      >
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                        <span>Verify &amp; Activate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onRejectBusiness?.(biz.id);
                          notify(`Declined ${biz.businessName}`);
                        }}
                        className="min-h-[48px] rounded-lg border border-error/30 bg-error-container px-gutter-md font-label text-label-sm text-on-error-container hover:bg-error hover:text-on-error"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}

        {/* AUDIT LOG TAB */}
        {activeTab === 'audit' && (
          <section className="card-surface overflow-hidden">
            <header className="border-b border-outline-variant px-gutter-lg py-gutter-md">
              <h2 className="font-headline text-title-md text-on-surface">
                Verification Audit Log (RA 10173)
              </h2>
              <p className="font-body text-label-sm text-on-surface-variant">
                Every approval, rejection, and visit schedule recorded for compliance traceability.
              </p>
            </header>
            {auditLog.length === 0 ? (
              <div className="p-gutter-lg">
                <EmptyState
                  icon={History}
                  title="No audit events yet"
                  description="Verification decisions will appear here automatically."
                />
              </div>
            ) : (
              <ul className="divide-y divide-outline-variant">
                {auditLog.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-gutter-lg py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="font-label text-label-sm text-on-surface">
                        {entry.action} — <span className="font-normal">{entry.target}</span>
                      </p>
                      <p className="font-body text-xs text-on-surface-variant">
                        By {entry.actor} · {formatDateTime(entry.timestamp)}
                      </p>
                    </div>
                    <StatusBadge tone={entry.tone}>
                      {entry.tone === 'success'
                        ? 'Approved'
                        : entry.tone === 'error'
                          ? 'Declined'
                          : 'Scheduled'}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {/* Mobile Bottom Nav */}
      <BottomNavigation
        ariaLabel="Admin navigation"
        activeId={activeTab}
        className="lg:hidden"
        items={navItems}
        onSelect={(id) => {
          setActiveTab(id);
          setRejectingId(null);
        }}
      />

      <Toast message={toastMsg} />
    </section>
  );
};

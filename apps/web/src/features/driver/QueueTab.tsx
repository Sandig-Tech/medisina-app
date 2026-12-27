import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Package,
  Pill,
  RotateCcw,
} from 'lucide-react';
import type { DriverQueueTicket } from '../../store/medisinaStore';
import { StatusBadge } from '../shared/StatusBadge';
import { EmptyState } from '../shared/EmptyState';

type QueueFilter = 'all' | 'available' | 'active';

interface QueueTabProps {
  driverQueue: DriverQueueTicket[];
  onAccept: (ticketId: string) => Promise<boolean>;
  onActivate: (ticketId: string) => void;
  onDecline: (ticketId: string) => Promise<boolean>;
  onWithdraw: (ticketId: string) => void;
  onToast: (message: string) => void;
  onOpenRun: () => void;
}

const FILTER_EMPTY_STATES: Record<QueueFilter, { title: string; desc: string }> = {
  all: { title: 'No jobs right now', desc: 'Verified botica orders will pop up here when ready.' },
  available: { title: 'No new pickup requests', desc: 'Stay online — new deliveries appear automatically.' },
  active: { title: 'No active deliveries', desc: 'Tap Accept Job on an open ticket to begin.' },
};

export const QueueTab: React.FC<QueueTabProps> = ({
  driverQueue,
  onAccept,
  onActivate,
  onDecline,
  onWithdraw,
  onToast,
  onOpenRun,
}) => {
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [pendingTicketId, setPendingTicketId] = useState<string | null>(null);
  const activeCount = driverQueue.filter((ticket) => ticket.accepted).length;
  const availableCount = driverQueue.length - activeCount;
  const visibleTickets = useMemo(
    () =>
      [...driverQueue]
        .sort((left, right) => Number(left.accepted) - Number(right.accepted))
        .filter((ticket) => filter === 'all' || ticket.accepted === (filter === 'active')),
    [driverQueue, filter]
  );

  const acceptTicket = async (ticket: DriverQueueTicket) => {
    setPendingTicketId(ticket.id);
    try {
      if (await onAccept(ticket.id)) {
        onToast(`${ticket.orderNumber} accepted — ready for pickup!`);
      }
    } finally {
      setPendingTicketId(null);
    }
  };

  const declineTicket = async (ticket: DriverQueueTicket) => {
    setPendingTicketId(ticket.id);
    try {
      if (await onDecline(ticket.id)) {
        onToast(`${ticket.orderNumber} passed to other riders — order stays active.`);
      }
    } finally {
      setPendingTicketId(null);
    }
  };

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-md">
      {/* Grab / Foodpanda-style Job Filter Strip */}
      <div
        className="grid grid-cols-3 gap-1 rounded-xl border border-outline-variant bg-surface-container p-1"
        role="group"
        aria-label="Filter delivery queue"
      >
        {([
          ['all', `All (${driverQueue.length})`],
          ['available', `New Jobs (${availableCount})`],
          ['active', `My Jobs (${activeCount})`],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={`min-h-[46px] rounded-lg px-1 font-label text-xs font-bold transition-colors sm:text-label-sm ${
              filter === value
                ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-xs)]'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {visibleTickets.length === 0 ? (
        <EmptyState
          icon={Package}
          title={FILTER_EMPTY_STATES[filter].title}
          description={FILTER_EMPTY_STATES[filter].desc}
        />
      ) : (
        visibleTickets.map((ticket) => {
          const isPending = pendingTicketId === ticket.id;
          return (
            <article
              key={ticket.id}
              className={`card-surface overflow-hidden ${
                !ticket.accepted ? 'border-secondary/40' : 'border-primary/35'
              }`}
            >
              {/* Top Job Banner: Status + Big Bold Order/COD Total */}
              <header
                className={`flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-sm ${
                  ticket.accepted ? 'bg-primary-container/60' : 'bg-success-container/60'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <StatusBadge
                    tone={ticket.accepted ? 'primary' : 'success'}
                    icon={ticket.accepted ? CheckCircle2 : undefined}
                  >
                    {ticket.accepted ? 'ACTIVE JOB' : 'NEW JOB'}
                  </StatusBadge>
                  <span className="truncate font-mono text-mono-sm text-on-surface">
                    {ticket.orderNumber}
                  </span>
                </div>
                <span className="shrink-0 money-amount text-headline-md text-on-surface">
                  ₱{ticket.totalPrice.toFixed(2)}
                </span>
              </header>

              {/* Grab/Foodpanda-style Vertical Route Timeline */}
              <div className="flex flex-col gap-gutter-md p-gutter-lg">
                <div className="relative flex flex-col gap-gutter-md">
                  <span
                    aria-hidden="true"
                    className="absolute bottom-7 left-[11px] top-6 border-l-2 border-dashed border-outline-variant"
                  />
                  <div className="relative flex items-start gap-3">
                    <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-primary-container ring-4 ring-surface-container-lowest">
                      <span className="size-2.5 rounded-full bg-primary" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-label text-xs font-bold uppercase tracking-wider text-primary">
                        Pick up
                      </p>
                      <p className="font-headline text-title-md text-on-surface">
                        {ticket.pickupName}
                      </p>
                      {ticket.pickupAddress && (
                        <p className="font-body text-label-sm text-on-surface-variant">
                          {ticket.pickupAddress}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="relative flex items-start gap-3">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-secondary-container text-secondary ring-4 ring-surface-container-lowest">
                      <MapPin className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-label text-xs font-bold uppercase tracking-wider text-secondary">
                        Drop off · {ticket.patientName}
                      </p>
                      <p className="font-headline text-title-md text-on-surface">
                        {ticket.dropoffAddress}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Package summary */}
                <div className="flex items-center gap-2 rounded-lg border border-outline-variant/70 bg-surface-container-low px-gutter-md py-2.5">
                  <Pill className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate font-body text-body-md text-on-surface">
                    {ticket.medSummary}
                  </span>
                </div>

                {/* One-Handed Grab/Foodpanda Action Buttons */}
                {!ticket.accepted ? (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => void acceptTicket(ticket)}
                      aria-label={`Accept ${ticket.orderNumber}`}
                      className="min-h-[54px] w-full rounded-xl bg-secondary font-headline text-title-md text-on-secondary shadow-[var(--shadow-xs)] transition-colors hover:bg-secondary-hover disabled:opacity-60"
                    >
                      {isPending ? 'Accepting…' : 'Accept Job'}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => void declineTicket(ticket)}
                      className="min-h-[46px] w-full rounded-xl border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface-variant transition-colors hover:bg-surface-container disabled:opacity-60"
                    >
                      Pass to other riders
                    </button>
                    <p className="text-center font-body text-xs text-on-surface-variant">
                      Passing does not cancel the order; other riders can still accept it.
                    </p>
                  </div>
                ) : (
                  <div
                    className={`grid gap-gutter-sm ${
                      ticket.deliveryStep === 1 ? 'grid-cols-[minmax(0,1fr)_auto]' : 'grid-cols-1'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onActivate(ticket.id);
                        onToast(`Opening trip ${ticket.orderNumber}.`);
                      }}
                      className="min-h-[54px] rounded-xl bg-primary px-gutter-md font-headline text-title-md text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover"
                    >
                      Open Active Trip
                    </button>
                    {ticket.deliveryStep === 1 && (
                      <button
                        type="button"
                        onClick={() => onWithdraw(ticket.id)}
                        aria-label={`Withdraw ${ticket.orderNumber}`}
                        className="inline-flex min-h-[54px] items-center justify-center gap-1.5 rounded-xl border border-error/40 bg-error-container/50 px-gutter-md font-label text-label-sm text-error transition-colors hover:bg-error-container"
                      >
                        <RotateCcw className="size-4" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })
      )}

      {activeCount > 0 && (
        <button
          type="button"
          onClick={onOpenRun}
          className="min-h-[48px] rounded-xl border border-primary/25 bg-primary-container/60 font-label text-label-md text-primary transition-colors hover:bg-primary-container"
        >
          Go to Active Trip
        </button>
      )}
    </div>
  );
};

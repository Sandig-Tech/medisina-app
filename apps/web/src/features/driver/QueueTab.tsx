import React, { useMemo, useState } from 'react';
import type { DriverQueueTicket } from '../../store/medisinaStore';
import { motion } from 'motion/react';
import { enterMotion } from '../../lib/motion';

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

const FILTER_EMPTY_STATES: Record<QueueFilter, string> = {
  all: 'No deliveries to show.',
  available: 'No available pickups right now.',
  active: 'You have no active runs.',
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
        .filter((ticket) =>
          filter === 'all' || ticket.accepted === (filter === 'active')
        ),
    [driverQueue, filter]
  );

  const acceptTicket = async (ticket: DriverQueueTicket) => {
    setPendingTicketId(ticket.id);
    try {
      if (await onAccept(ticket.id)) {
        onToast(`${ticket.orderNumber} added to your route.`);
      }
    } finally {
      setPendingTicketId(null);
    }
  };

  const declineTicket = async (ticket: DriverQueueTicket) => {
    setPendingTicketId(ticket.id);
    try {
      if (await onDecline(ticket.id)) {
        onToast(`${ticket.orderNumber} declined and removed from your queue.`);
      }
    } finally {
      setPendingTicketId(null);
    }
  };

  return (
    <div id="nav-panel-queue" role="tabpanel" aria-labelledby="nav-queue" className="mt-gutter-lg flex flex-col gap-gutter-md">
      <h2 className="font-headline text-headline-md text-on-surface">Delivery queue</h2>
      <div
        className="grid grid-cols-3 gap-gutter-xs rounded-md border border-outline-variant bg-surface-container p-gutter-xs"
        role="group"
        aria-label="Filter delivery queue"
      >
        {([
          ['all', `All (${driverQueue.length})`],
          ['available', `Available (${availableCount})`],
          ['active', `My runs (${activeCount})`],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={`min-h-[42px] rounded-DEFAULT px-gutter-xs font-label text-label-sm transition-colors ${
              filter === value
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container-lowest'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {visibleTickets.length === 0 ? (
        <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center">
          <span className="material-symbols-outlined text-headline-lg text-primary" aria-hidden="true">
            inventory_2
          </span>
          <p className="mt-gutter-sm font-body text-body-md text-on-surface-variant">
            {FILTER_EMPTY_STATES[filter]}
          </p>
        </div>
      ) : (
        visibleTickets.map((ticket) => {
          const isPending = pendingTicketId === ticket.id;
          return (
            <motion.article {...enterMotion}
              key={ticket.id}
              className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg"
            >
              <header className="flex items-start justify-between gap-gutter-sm">
                <h3 className="min-w-0 font-headline text-title-md text-on-surface">
                  {ticket.orderNumber}
                </h3>
                <span
                  className={`inline-flex shrink-0 items-center gap-gutter-xs rounded-DEFAULT px-gutter-sm py-gutter-xs font-label text-label-sm ${
                    ticket.accepted
                      ? 'bg-primary-container text-on-primary-container'
                      : 'bg-success-container text-on-success-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {ticket.accepted ? 'check_circle' : 'schedule'}
                  </span>
                  {ticket.accepted ? 'Accepted' : 'Available'}
                </span>
              </header>

              <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
                <div className="flex items-start gap-gutter-sm">
                  <span className="material-symbols-outlined mt-0.5 text-primary" aria-hidden="true">
                    storefront
                  </span>
                  <div className="min-w-0">
                    <p className="font-label text-label-sm text-on-surface-variant">Pickup</p>
                    <p className="font-body text-body-md text-on-surface">{ticket.pickupName}</p>
                    {ticket.pickupAddress && (
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {ticket.pickupAddress}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-gutter-sm">
                  <span className="material-symbols-outlined mt-0.5 text-primary" aria-hidden="true">
                    location_on
                  </span>
                  <div className="min-w-0">
                    <p className="font-label text-label-sm text-on-surface-variant">Drop-off</p>
                    <p className="font-body text-body-md text-on-surface">
                      {ticket.dropoffAddress}
                    </p>
                    <p className="font-body text-label-sm text-on-surface-variant">
                      {ticket.patientName}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-gutter-sm border-t border-outline-variant pt-gutter-md">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  medication
                </span>
                <div className="min-w-0">
                  <p className="font-label text-label-sm text-on-surface-variant">Medicine</p>
                  <p className="font-body text-body-md text-on-surface">{ticket.medSummary}</p>
                </div>
              </div>

              <div className="flex items-end justify-between gap-gutter-md border-t border-outline-variant pt-gutter-md">
                <span className="font-label text-label-sm text-on-surface-variant">Order total</span>
                <span className="money-amount text-headline-md text-primary">
                  ₱{ticket.totalPrice.toFixed(2)}
                </span>
              </div>

              {!ticket.accepted ? (
                <>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => void acceptTicket(ticket)}
                    aria-label={`Accept ${ticket.orderNumber}`}
                    className="min-h-[48px] w-full rounded-md bg-primary font-label text-label-lg text-on-primary transition-colors hover:bg-primary-container disabled:opacity-60"
                  >
                    {isPending ? 'Accepting…' : 'Accept Pickup'}
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => void declineTicket(ticket)}
                    className="min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-lowest font-label text-label-lg text-primary transition-colors hover:bg-surface-container-low disabled:opacity-60"
                  >
                    Decline
                  </button>
                </>
              ) : (
                <div className={`grid gap-gutter-sm ${ticket.deliveryStep === 1 ? 'grid-cols-[minmax(0,1fr)_auto]' : 'grid-cols-1'}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onActivate(ticket.id);
                      onToast(`${ticket.orderNumber} selected. Opening Active trip.`);
                    }}
                    className="min-h-[48px] rounded-md bg-secondary px-gutter-sm font-label text-label-md text-on-secondary transition-colors hover:bg-secondary/90"
                  >
                    Start Active Run
                  </button>
                  {ticket.deliveryStep === 1 && (
                    <button
                      type="button"
                      onClick={() => onWithdraw(ticket.id)}
                      aria-label={`Withdraw ${ticket.orderNumber}`}
                      className="inline-flex min-h-[48px] items-center justify-center gap-gutter-xs rounded-md border border-error px-gutter-sm font-label text-label-sm text-error"
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        assignment_return
                      </span>
                      Withdraw
                    </button>
                  )}
                </div>
              )}
            </motion.article>
          );
        })
      )}
      {activeCount > 0 && (
        <button
          type="button"
          onClick={onOpenRun}
          className="min-h-[44px] rounded-md border border-outline-variant bg-surface-container-lowest font-label text-label-sm text-primary"
        >
          Open Active trip
        </button>
      )}
    </div>
  );
};

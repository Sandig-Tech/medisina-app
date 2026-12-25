import React, { useMemo, useState } from 'react';
import { formatOrderNumber } from '../../lib/format';
import type { DriverQueueTicket } from '../../store/medisinaStore';

type QueueFilter = 'all' | 'available' | 'active';

interface QueueTabProps {
  driverQueue: DriverQueueTicket[];
  onAccept: (ticketId: string) => Promise<boolean>;
  onActivate: (ticketId: string) => void;
  onDecline: (ticketId: string) => Promise<boolean>;
  onToast: (message: string) => void;
  onOpenRun: () => void;
}

export const QueueTab: React.FC<QueueTabProps> = ({
  driverQueue,
  onAccept,
  onActivate,
  onDecline,
  onToast,
  onOpenRun,
}) => (
  <QueueTabContent
    driverQueue={driverQueue}
    onAccept={onAccept}
    onActivate={onActivate}
    onDecline={onDecline}
    onToast={onToast}
    onOpenRun={onOpenRun}
  />
);

const QueueTabContent: React.FC<QueueTabProps> = ({
  driverQueue,
  onAccept,
  onActivate,
  onDecline,
  onToast,
  onOpenRun,
}) => {
  const [filter, setFilter] = useState<QueueFilter>('all');
  const activeCount = driverQueue.filter((ticket) => ticket.accepted).length;
  const availableCount = driverQueue.length - activeCount;
  const visibleTickets = useMemo(
    () => driverQueue.filter((ticket) =>
      filter === 'all' || (filter === 'active' ? ticket.accepted : !ticket.accepted)
    ),
    [driverQueue, filter]
  );

  return (
  <div role="tabpanel" className="mt-gutter-lg flex flex-col gap-gutter-md">
    <div className="grid grid-cols-3 gap-gutter-xs rounded-md border border-outline-variant bg-surface-container p-gutter-xs" role="group" aria-label="Filter delivery queue">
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
          className={`min-h-[42px] rounded-DEFAULT px-gutter-xs font-label text-label-sm ${filter === value ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
        >
          {label}
        </button>
      ))}
    </div>
    {visibleTickets.length === 0 ? (
      <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg text-center">
        <p className="font-body text-body-md text-on-surface-variant">
          {filter === 'active' ? 'You have no active runs.' : filter === 'available' ? 'No available pickups right now.' : 'No deliveries to show.'}
        </p>
      </div>
    ) : (
      visibleTickets.map((ticket) => (
        <article
          key={ticket.id}
          className="min-w-0 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <header className="flex min-w-0 items-start justify-between gap-gutter-sm">
            <div className="min-w-0">
              <h3 title={ticket.orderNumber} className="font-headline text-title-md text-on-surface break-words">
                {formatOrderNumber(ticket.orderNumber)}
              </h3>
              <p className="font-body text-body-md text-on-surface-variant break-words">
                {ticket.routeLabel}
              </p>
              <p className="font-body text-label-sm text-on-surface-variant mt-gutter-xs break-words">
                {ticket.medSummary} · {ticket.patientName}
              </p>
            </div>
            <span className="font-mono text-mono-md text-primary tabular-nums shrink-0">
              ₱{ticket.totalPrice.toFixed(2)}
            </span>
          </header>

          {!ticket.accepted ? (
            <button
              type="button"
              onClick={async () => {
                if (await onAccept(ticket.id)) onToast(`${formatOrderNumber(ticket.orderNumber)} accepted. You can start it from My runs.`);
              }}
              aria-label={`Accept ${formatOrderNumber(ticket.orderNumber)}`}
              className="min-h-[48px] w-full rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary/90 transition-colors"
            >
              Accept Pickup
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onActivate(ticket.id);
                onOpenRun();
                onToast(`Switched active run to ${formatOrderNumber(ticket.orderNumber)}`);
              }}
              className="min-h-[48px] w-full rounded-md bg-secondary text-on-secondary font-label text-label-lg hover:opacity-95 transition-opacity"
            >
              Start Active Run
            </button>
          )}
          {!ticket.accepted && (
            <button
              type="button"
              onClick={async () => {
                if (await onDecline(ticket.id)) onToast(`${formatOrderNumber(ticket.orderNumber)} declined and removed from your queue.`);
              }}
              className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant text-primary font-label text-label-lg hover:bg-surface-container-low transition-colors"
            >
              Decline
            </button>
          )}
        </article>
      ))
    )}
  </div>
  );
};

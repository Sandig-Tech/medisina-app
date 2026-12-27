import React, { useEffect, useRef, type FormEvent } from 'react';
import {
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  Route,
  Send,
  UserRound,
} from 'lucide-react';
import type { ChatMessage, ResetaOrder } from '../../store/medisinaStore';
import { displayOrderNumber } from '../../store/mappers';
import { EmptyState } from '../shared/EmptyState';
import { StatusBadge } from '../shared/StatusBadge';

interface ChatTabProps {
  activeOrder?: ResetaOrder;
  activeOrders: ResetaOrder[];
  driverMessages: ChatMessage[];
  chatInput: string;
  onChatInputChange: (value: string) => void;
  onSendChat: (event: FormEvent) => void;
  onSendQuickReply: (message: string) => void;
  onSelectOrder: (orderId: string) => void;
  onOpenRun: () => void;
}

const quickReplies = [
  { icon: Navigation, message: 'I am nearby' },
  { icon: MapPin, message: 'I am at the pickup point' },
  { icon: Clock, message: 'Waiting for customer' },
] as const;

export const ChatTab: React.FC<ChatTabProps> = ({
  activeOrder,
  activeOrders,
  driverMessages,
  chatInput,
  onChatInputChange,
  onSendChat,
  onSendQuickReply,
  onSelectOrder,
  onOpenRun,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const lastMessageId = driverMessages[driverMessages.length - 1]?.id;

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [activeOrder?.id, driverMessages.length, lastMessageId]);

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-md">
      {!activeOrder ? (
        <EmptyState
          icon={MessageCircle}
          title="No active chat"
          description="Accept a job from the queue to message the customer."
        />
      ) : (
        <div className="card-surface overflow-hidden">
          {activeOrders.length > 1 && (
            <div
              role="group"
              aria-label="Chats by delivery"
              className="flex gap-2 overflow-x-auto border-b border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
            >
              {activeOrders.map((order) => {
                const selected = order.id === activeOrder.id;
                return (
                  <button
                    key={order.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectOrder(order.id)}
                    className={`min-h-[44px] shrink-0 rounded-full border px-gutter-md font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                      selected
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {displayOrderNumber(order.orderNumber)} · {order.patientName || 'Patient'}
                  </button>
                );
              })}
            </div>
          )}

          <header className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant px-gutter-md py-gutter-md">
            <div className="flex min-w-0 flex-1 items-center gap-gutter-sm">
              <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-primary-container text-primary">
                <UserRound className="size-5" aria-hidden="true" />
                <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-secondary ring-2 ring-surface-container-lowest" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="truncate font-headline text-title-md text-on-surface">
                  {activeOrder.patientName || 'Customer'}
                </h3>
                <p className="truncate font-body text-label-sm text-on-surface-variant">
                  {displayOrderNumber(activeOrder.orderNumber)} · {activeOrder.dropoffAddress}
                </p>
              </div>
            </div>
            <StatusBadge tone={activeOrder.deliveryStep === 4 ? 'success' : 'primary'}>
              {activeOrder.deliveryStep === 4 ? 'Delivered' : 'On run'}
            </StatusBadge>
          </header>

          <div
            ref={scrollContainerRef}
            aria-live="polite"
            className="flex max-h-[320px] min-h-[200px] flex-col gap-3 overflow-y-auto bg-surface-container-low/50 px-gutter-md py-gutter-md"
          >
            {driverMessages.length === 0 ? (
              <p className="my-auto text-center font-body text-body-md text-on-surface-variant">
                Tap a quick reply below to update the customer.
              </p>
            ) : (
              driverMessages.map((message) => (
                <div
                  key={message.id}
                  className={`flex max-w-[85%] flex-col gap-1 ${
                    message.isSelf ? 'items-end self-end' : 'items-start self-start'
                  }`}
                >
                  {!message.isSelf && (
                    <span className="px-1 font-label text-xs font-medium text-on-surface-variant">
                      Customer
                    </span>
                  )}
                  <div
                    className={`rounded-2xl px-4 py-2.5 shadow-[var(--shadow-xs)] ${
                      message.isSelf
                        ? 'rounded-br-sm bg-primary text-on-primary'
                        : 'rounded-bl-sm border border-outline-variant bg-surface-container-lowest text-on-surface'
                    }`}
                  >
                    <p className="font-body text-body-lg leading-snug">{message.text}</p>
                  </div>
                  <span className="px-1 font-mono text-xs text-on-surface-variant">
                    {message.timestamp}
                  </span>
                </div>
              ))
            )}
          </div>

          <div
            className="flex flex-wrap gap-2 border-t border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
            aria-label="Driver quick replies"
          >
            {quickReplies.map(({ icon: Icon, message }) => (
              <button
                key={message}
                type="button"
                onClick={() => onSendQuickReply(message)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-primary/25 bg-primary-container/50 px-gutter-md font-label text-xs font-semibold text-primary transition-colors hover:bg-primary-container"
              >
                <Icon className="size-3.5" aria-hidden="true" />
                <span>{message}</span>
              </button>
            ))}
          </div>

          <form
            onSubmit={onSendChat}
            className="flex items-center gap-gutter-sm border-t border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(event) => onChatInputChange(event.target.value)}
              placeholder="Message customer…"
              aria-label={`Message ${activeOrder.patientName || 'customer'} about ${activeOrder.orderNumber}`}
              className="min-h-[48px] min-w-0 flex-1 rounded-full border border-outline-variant bg-surface-container-low px-gutter-lg font-body text-body-lg text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
            <button
              type="submit"
              aria-label="Send message to customer"
              className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover"
            >
              <Send className="size-5" aria-hidden="true" />
            </button>
          </form>

          <div className="border-t border-outline-variant bg-surface-container-low/50 px-gutter-md py-gutter-sm">
            <button
              type="button"
              onClick={onOpenRun}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary-container px-gutter-md font-label text-label-md font-bold text-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary hover:text-on-primary"
            >
              <Route className="size-4 shrink-0" aria-hidden="true" />
              <span>View active trip</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

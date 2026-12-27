import React, { useEffect, useRef } from 'react';
import {
  Bike,
  KeyRound,
  MessageCircle,
  Send,
  Store,
} from 'lucide-react';
import type {
  ChatMessage,
  ResetaOrder,
  StockPing,
  ThreadTarget,
} from '../../store/medisinaStore';
import { displayOrderNumber } from '../../store/mappers';
import { StatusBadge } from '../shared/StatusBadge';
import { EmptyState } from '../shared/EmptyState';

interface CustomerChatsPanelProps {
  chatChannel: 'pharma' | 'driver';
  activeOrder?: ResetaOrder;
  driverChatOrder?: ResetaOrder;
  driverChatOrders: ResetaOrder[];
  pings: StockPing[];
  effectivePingId: string | null;
  pharmaTarget: ThreadTarget | null;
  driverTarget: ThreadTarget | null;
  pharmaMessages: ChatMessage[];
  driverMessages: ChatMessage[];
  pharmaInput: string;
  driverInput: string;
  onChannelChange: (channel: 'pharma' | 'driver') => void;
  onSelectPing: (pingId: string | null) => void;
  onSelectDriverOrder: (orderId: string) => void;
  onPharmaInputChange: (value: string) => void;
  onDriverInputChange: (value: string) => void;
  onSendPharma: (event: React.FormEvent) => void;
  onSendDriver: (event: React.FormEvent) => void;
}

const MessengerBubbleList: React.FC<{
  messages: ChatMessage[];
  senderLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  threadId: string;
}> = ({ messages, senderLabel, emptyTitle, emptyDescription, threadId }) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const lastMessageId = messages[messages.length - 1]?.id;

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [threadId, messages.length, lastMessageId]);

  return (
    <div
      ref={scrollContainerRef}
      aria-live="polite"
      className="flex max-h-[360px] min-h-[220px] flex-col gap-3 overflow-y-auto bg-surface-container-low/50 px-gutter-md py-gutter-md"
    >
      {messages.length === 0 ? (
        <div className="my-auto">
          <EmptyState
            icon={MessageCircle}
            title={emptyTitle}
            description={emptyDescription}
          />
        </div>
      ) : (
        messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex max-w-[85%] flex-col gap-1 ${
              msg.isSelf ? 'items-end self-end' : 'items-start self-start'
            }`}
          >
            {!msg.isSelf && (
              <span className="px-1 font-label text-xs font-medium text-on-surface-variant">
                {senderLabel}
              </span>
            )}
            <div
              className={`rounded-2xl px-4 py-2.5 shadow-[var(--shadow-xs)] ${
                msg.isSelf
                  ? 'rounded-br-sm bg-primary text-on-primary'
                  : 'rounded-bl-sm border border-outline-variant bg-surface-container-lowest text-on-surface'
              }`}
            >
              <p className="font-body text-body-lg leading-snug">{msg.text}</p>
            </div>
            <span className="px-1 font-mono text-xs text-on-surface-variant">
              {msg.timestamp}
            </span>
          </div>
        ))
      )}
    </div>
  );
};

export const CustomerChatsPanel: React.FC<CustomerChatsPanelProps> = ({
  chatChannel,
  activeOrder,
  driverChatOrder,
  driverChatOrders,
  pings,
  effectivePingId,
  pharmaTarget,
  driverTarget,
  pharmaMessages,
  driverMessages,
  pharmaInput,
  driverInput,
  onChannelChange,
  onSelectPing,
  onSelectDriverOrder,
  onPharmaInputChange,
  onDriverInputChange,
  onSendPharma,
  onSendDriver,
}) => {
  const riderStatus = driverChatOrder
    ? driverChatOrder.deliveryStep === 4
      ? 'Delivered'
      : driverChatOrder.deliveryStep === 3
        ? 'On the way'
        : driverChatOrder.deliveryStep === 2
          ? 'Picked up'
          : 'Assigned'
    : null;

  return (
    <div role="tabpanel" className="flex flex-col gap-gutter-md">
      {/* Messenger-style Thread Tabs */}
      <div
        role="tablist"
        aria-label="Chat channels"
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-outline-variant bg-surface-container p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={chatChannel === 'pharma'}
          onClick={() => onChannelChange('pharma')}
          className={`flex min-h-[58px] min-w-0 items-center gap-2.5 rounded-lg px-gutter-sm py-2 text-left transition-colors ${
            chatChannel === 'pharma'
              ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-xs)]'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-primary-container text-primary">
            <Store className="size-5" aria-hidden="true" />
            <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-secondary ring-2 ring-surface-container-lowest" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-label text-label-md">Pharmacist</span>
            <span className="block truncate font-body text-xs text-on-surface-variant">
              {activeOrder ? displayOrderNumber(activeOrder.orderNumber) : 'Ask about stock'}
            </span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={chatChannel === 'driver'}
          onClick={() => onChannelChange('driver')}
          className={`flex min-h-[58px] min-w-0 items-center gap-2.5 rounded-lg px-gutter-sm py-2 text-left transition-colors ${
            chatChannel === 'driver'
              ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-xs)]'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-success-container text-secondary">
            <Bike className="size-5" aria-hidden="true" />
            {driverChatOrder && (
              <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-secondary ring-2 ring-surface-container-lowest" aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-label text-label-md">Rider</span>
            <span className="block truncate font-body text-xs text-on-surface-variant">
              {driverChatOrder ? displayOrderNumber(driverChatOrder.orderNumber) : 'After dispatch'}
            </span>
          </span>
        </button>
      </div>

      {/* Pharmacist Thread */}
      {chatChannel === 'pharma' ? (
        <div className="card-surface overflow-hidden">
          {pings.length > 0 && (
            <div
              className="flex gap-2 overflow-x-auto border-b border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
              aria-label="Pharmacy conversations"
            >
              {activeOrder && (
                <button
                  type="button"
                  onClick={() => onSelectPing(null)}
                  className={`min-h-[44px] shrink-0 rounded-full border px-gutter-md font-label text-label-sm whitespace-nowrap transition-colors ${
                    effectivePingId === null
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                  }`}
                >
                  Order chat
                </button>
              )}
              {pings.map((ping) => (
                <button
                  key={ping.id}
                  type="button"
                  onClick={() => onSelectPing(ping.id)}
                  className={`min-h-[44px] shrink-0 rounded-full border px-gutter-md font-label text-label-sm whitespace-nowrap transition-colors ${
                    effectivePingId === ping.id
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                  }`}
                >
                  {ping.medLabel}
                </button>
              ))}
            </div>
          )}

          <header className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant px-gutter-md py-gutter-md">
            <div className="flex min-w-0 items-center gap-gutter-sm">
              <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-primary-container text-primary">
                <Store className="size-5" aria-hidden="true" />
                <span className="absolute bottom-0 right-0 size-3 rounded-full bg-secondary ring-2 ring-surface-container-lowest" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-headline text-title-md text-on-surface">
                  {pharmaTarget?.kind === 'ping' ? 'Stock Check Chat' : 'Pharmacy Chat'}
                </h2>
                <p className="truncate font-body text-label-sm text-secondary">
                  {activeOrder ? activeOrder.boticaName : 'Active now'}
                </p>
              </div>
            </div>
            <StatusBadge tone="success">Online</StatusBadge>
          </header>

          <MessengerBubbleList
            threadId={pharmaTarget ? `${pharmaTarget.kind}:${pharmaTarget.kind === 'ping' ? pharmaTarget.pingId : pharmaTarget.orderId}` : 'pharma-none'}
            messages={pharmaMessages}
            senderLabel="Pharmacist"
            emptyTitle={pharmaTarget ? 'Say hello!' : 'No chat yet'}
            emptyDescription={
              pharmaTarget
                ? 'Type your question below — the pharmacist will reply here.'
                : 'Ping a botica or place an order to start chatting.'
            }
          />

          <form
            onSubmit={onSendPharma}
            className="flex items-center gap-gutter-sm border-t border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
          >
            <input
              type="text"
              value={pharmaInput}
              onChange={(event) => onPharmaInputChange(event.target.value)}
              placeholder="Write a message…"
              aria-label="Message the pharmacist"
              className="min-h-[48px] min-w-0 flex-1 rounded-full border border-outline-variant bg-surface-container-low px-gutter-lg font-body text-body-lg text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
            <button
              type="submit"
              aria-label="Send message to pharmacist"
              className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover"
            >
              <Send className="size-5" aria-hidden="true" />
            </button>
          </form>
        </div>
      ) : (
        /* Rider Thread */
        <div className="card-surface overflow-hidden">
          {driverChatOrders.length > 1 && (
            <div
              role="group"
              aria-label="Chats by delivery"
              className="flex gap-2 overflow-x-auto border-b border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
            >
              {driverChatOrders.map((order) => {
                const selected = order.id === driverChatOrder?.id;
                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => onSelectDriverOrder(order.id)}
                    aria-pressed={selected}
                    className={`min-h-[44px] shrink-0 rounded-full border px-gutter-md font-label text-label-sm whitespace-nowrap transition-colors ${
                      selected
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {displayOrderNumber(order.orderNumber)}
                  </button>
                );
              })}
            </div>
          )}

          <header className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant px-gutter-md py-gutter-md">
            <div className="flex min-w-0 items-center gap-gutter-sm">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-success-container text-secondary">
                <Bike className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-headline text-title-md text-on-surface">
                  Delivery Rider
                </h2>
                <p className="truncate font-body text-label-sm text-on-surface-variant">
                  {driverChatOrder
                    ? `Order ${displayOrderNumber(driverChatOrder.orderNumber)}`
                    : 'Opens once a rider accepts your order'}
                </p>
              </div>
            </div>
            {riderStatus && (
              <StatusBadge tone={driverChatOrder?.deliveryStep === 4 ? 'success' : 'primary'}>
                {riderStatus}
              </StatusBadge>
            )}
          </header>

          {driverChatOrder?.deliveryStep !== 4 && driverChatOrder?.pickupPin && (
            <div
              role="note"
              aria-label="Private delivery PIN"
              className="flex items-center justify-between gap-gutter-md border-b border-primary/15 bg-primary-container px-gutter-md py-gutter-sm text-on-primary-container"
            >
              <span className="flex items-center gap-2 font-label text-label-sm">
                <KeyRound className="size-5 shrink-0 text-primary" aria-hidden="true" />
                <span>Show PIN in person (not in chat)</span>
              </span>
              <strong className="shrink-0 rounded-md bg-surface-container-lowest px-3 py-1 font-mono text-title-md tracking-[0.25em] text-primary tabular-nums">
                {driverChatOrder.pickupPin}
              </strong>
            </div>
          )}

          <MessengerBubbleList
            threadId={driverTarget?.kind === 'order' ? `driver:${driverTarget.orderId}` : 'driver-none'}
            messages={driverMessages}
            senderLabel="Rider"
            emptyTitle={driverTarget ? 'No messages yet' : 'No rider assigned yet'}
            emptyDescription={
              driverTarget
                ? 'Send landmark notes or gate instructions to your rider.'
                : 'Your rider chat opens automatically after pickup assignment.'
            }
          />

          <form
            onSubmit={onSendDriver}
            className="flex items-center gap-gutter-sm border-t border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
          >
            <input
              type="text"
              value={driverInput}
              onChange={(event) => onDriverInputChange(event.target.value)}
              placeholder="Write a message to rider…"
              aria-label="Message your rider"
              className="min-h-[48px] min-w-0 flex-1 rounded-full border border-outline-variant bg-surface-container-low px-gutter-lg font-body text-body-lg text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
            <button
              type="submit"
              aria-label="Send message to rider"
              className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-on-primary shadow-[var(--shadow-xs)] transition-colors hover:bg-primary-hover"
            >
              <Send className="size-5" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

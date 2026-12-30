import React, { type FormEvent } from 'react';
import type { ChatMessage, ResetaOrder } from '../../store/medisinaStore';
import { displayOrderNumber } from '../../store/mappers';
import { useChatAutoScroll } from '../../hooks/useChatAutoScroll';
import { motion } from 'motion/react';
import { enterMotion } from '../../lib/motion';

interface ChatTabProps {
  activeOrder?: ResetaOrder;
  activeOrders: ResetaOrder[];
  driverMessages: ChatMessage[];
  threadLoading: boolean;
  chatInput: string;
  onChatInputChange: (value: string) => void;
  onSendChat: (event: FormEvent) => void;
  onSendQuickReply: (message: string) => void;
  onSelectOrder: (orderId: string) => void;
  onOpenRun: () => void;
}

const quickReplies = [
  { icon: 'near_me', message: 'I am nearby' },
  { icon: 'location_on', message: 'I am at the pickup point' },
  { icon: 'hourglass_top', message: 'Waiting for customer' },
] as const;

export const ChatTab: React.FC<ChatTabProps> = ({
  activeOrder,
  activeOrders,
  driverMessages,
  threadLoading,
  chatInput,
  onChatInputChange,
  onSendChat,
  onSendQuickReply,
  onSelectOrder,
  onOpenRun,
}) => (
  <ChatContent
    activeOrder={activeOrder}
    activeOrders={activeOrders}
    driverMessages={driverMessages}
    threadLoading={threadLoading}
    chatInput={chatInput}
    onChatInputChange={onChatInputChange}
    onSendChat={onSendChat}
    onSendQuickReply={onSendQuickReply}
    onSelectOrder={onSelectOrder}
    onOpenRun={onOpenRun}
  />
);

const ChatContent: React.FC<ChatTabProps> = ({
  activeOrder,
  activeOrders,
  driverMessages,
  threadLoading,
  chatInput,
  onChatInputChange,
  onSendChat,
  onSendQuickReply,
  onSelectOrder,
  onOpenRun,
}) => {
  const chatScrollRef = useChatAutoScroll(driverMessages);

  return (
  <div id="nav-panel-chat" role="tabpanel" aria-labelledby="nav-chat" className="mt-gutter-lg flex flex-col gap-gutter-md">
    <h2 className="font-headline text-headline-md text-on-surface">Chats</h2>
    {!activeOrder ? (
      <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center">
        <p className="font-body text-body-md text-on-surface-variant">
          Accept a delivery to open its customer chat.
        </p>
      </div>
    ) : (
      <div className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md">
        {activeOrders.length > 1 && (
          <div
            role="group"
            aria-label="Chats by delivery"
            className="flex gap-gutter-xs overflow-x-auto border-b border-outline-variant pb-gutter-sm"
          >
            {activeOrders.map((order) => (
              <button
                key={order.id}
                type="button"
                aria-pressed={order.id === activeOrder.id}
                aria-label={`Chat for ${order.orderNumber}, ${order.patientName || 'patient'}`}
                title={order.orderNumber}
                onClick={() => onSelectOrder(order.id)}
                className={`min-h-[44px] shrink-0 rounded-md border px-gutter-sm text-left transition-colors ${
                  order.id === activeOrder.id
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant bg-surface-container-low text-on-surface'
                }`}
              >
                <span className="block font-label text-label-sm">
                  {displayOrderNumber(order.orderNumber)}
                </span>
                <span className="block max-w-40 truncate font-body text-label-sm">
                  {order.patientName || 'Patient'}
                </span>
              </button>
            ))}
          </div>
        )}

        <header className="flex items-start justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-sm">
          <div className="flex min-w-0 flex-1 items-center gap-gutter-xs">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-container text-primary">
              <span className="material-symbols-outlined" aria-hidden="true">person</span>
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-headline text-title-md text-on-surface">
                {activeOrder.patientName || 'Customer'}
              </h3>
              {activeOrder.caregiverName && (
                <p className="truncate font-body text-label-sm text-on-surface-variant">
                  Caregiver: {activeOrder.caregiverName}
                </p>
              )}
              <p
                title={`${activeOrder.orderNumber} · ${activeOrder.dropoffAddress}`}
                className="mt-gutter-xs truncate font-body text-label-sm text-on-surface-variant"
              >
                {displayOrderNumber(activeOrder.orderNumber)} · {activeOrder.dropoffAddress}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-DEFAULT bg-success-container px-gutter-sm py-gutter-xs font-mono text-mono-sm text-on-success-container">
            {activeOrder.deliveryStep === 4 ? 'Delivered' : 'Active run'}
          </span>
        </header>

        <div ref={chatScrollRef} className="flex max-h-[260px] flex-col gap-gutter-sm overflow-y-auto pr-gutter-xs" aria-live="polite">
          {driverMessages.length === 0 && (
            <p role="status" className="font-body text-label-sm text-on-surface-variant">
              {threadLoading ? 'Loading messages…' : 'No messages yet.'}
            </p>
          )}
          {driverMessages.map((message) => (
            <motion.div {...enterMotion}
              key={message.id}
              className={`max-w-[85%] rounded-md p-gutter-sm ${
                message.isSelf
                  ? 'self-end bg-primary text-on-primary'
                  : 'self-start bg-surface-container-low text-on-surface'
              }`}
            >
              <p className="font-body text-body-md">{message.text}</p>
              <span
                className={`font-mono text-mono-sm ${
                  message.isSelf ? 'text-on-primary-container' : 'text-on-surface-variant'
                }`}
              >
                {message.timestamp}
              </span>
            </motion.div>
          ))}
        </div>

        <div className="flex flex-col gap-gutter-xs" aria-label="Driver quick replies">
          <span className="font-label text-label-sm text-on-surface-variant">Quick replies</span>
          <div className="flex flex-wrap gap-gutter-xs">
            {quickReplies.map(({ icon, message }) => (
              <button
                key={message}
                type="button"
                onClick={() => onSendQuickReply(message)}
                className="inline-flex min-h-[44px] items-center gap-gutter-xs rounded-full border border-outline-variant bg-surface-container-low px-gutter-md font-label text-label-sm text-primary transition-colors hover:bg-surface-container-high"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {icon}
                </span>
                {message}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={onSendChat}
          className="flex items-center gap-gutter-sm border-t border-outline-variant pt-gutter-sm"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(event) => onChatInputChange(event.target.value)}
            placeholder="Update customer..."
            aria-label={`Message ${activeOrder.patientName || 'customer'} about ${activeOrder.orderNumber}`}
            className="min-h-[44px] min-w-0 flex-1 rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface"
          />
          <button
            type="submit"
            className="min-h-[44px] shrink-0 rounded-md bg-primary px-gutter-md font-label text-label-sm text-on-primary"
          >
            Send
          </button>
        </form>

        <button
          type="button"
          onClick={onOpenRun}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-md text-on-primary transition-colors hover:bg-primary/90"
        >
          <span className="material-symbols-outlined" aria-hidden="true">route</span>
          View this run
        </button>
      </div>
    )}
  </div>
  );
};

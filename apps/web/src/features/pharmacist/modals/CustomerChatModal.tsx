import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import type { ChatMessage } from '../../../store/medisinaStore';
import { CHAT_QUICK_REPLIES } from '../formConstants';
import type { ActiveCustomerChat } from '../types';
import { Dialog } from '../../shared/Dialog';
import { EmptyState } from '../../shared/EmptyState';

interface CustomerChatModalProps {
  customer: ActiveCustomerChat;
  messages: ChatMessage[];
  onSendMessage: (customerId: string, text: string) => void;
  onClose: () => void;
}

export const CustomerChatModal: React.FC<CustomerChatModalProps> = ({
  customer,
  messages,
  onSendMessage,
  onClose,
}) => {
  const [chatInput, setChatInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const lastMessageId = messages[messages.length - 1]?.id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [customer.customerId, messages.length, lastMessageId]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!chatInput.trim()) return;
    onSendMessage(customer.customerId, chatInput);
    setChatInput('');
  };

  return (
    <Dialog
      open
      title={customer.customerName}
      subtitle={customer.contextLabel}
      closeLabel="Close customer chat"
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap gap-2" aria-label="Quick replies">
            {CHAT_QUICK_REPLIES.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onSendMessage(customer.customerId, chip)}
                className="min-h-[44px] rounded-full border border-outline-variant bg-surface-container-low px-gutter-md font-label text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container"
              >
                {chip}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-gutter-sm">
            <input
              type="text"
              value={chatInput}
              onChange={(event) => setChatInput(event.target.value)}
              placeholder={`Reply to ${customer.customerName}…`}
              aria-label={`Reply to ${customer.customerName}`}
              className="min-h-[46px] min-w-0 flex-1 rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-gutter-md font-label text-label-sm text-on-primary transition-colors hover:bg-primary-hover"
            >
              <Send className="size-4" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        </div>
      }
    >
      <div aria-live="polite" className="flex min-h-[180px] flex-col gap-gutter-sm">
        {messages.length === 0 ? (
          <div className="my-auto">
            <EmptyState
              icon={MessageSquare}
              title="No messages yet"
              description="Send a quick update or reply below."
            />
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`max-w-[85%] rounded-xl px-gutter-md py-2.5 shadow-[var(--shadow-xs)] ${
                msg.isSelf
                  ? 'self-end rounded-br-sm bg-primary text-on-primary'
                  : 'self-start rounded-bl-sm border border-outline-variant bg-surface-container-low text-on-surface'
              }`}
            >
              <p className="font-body text-body-md leading-snug">{msg.text}</p>
              <span
                className={`mt-1 block font-mono text-xs ${
                  msg.isSelf ? 'text-white/80' : 'text-on-surface-variant'
                }`}
              >
                {msg.timestamp}
              </span>
            </div>
          ))
        )}
        <div ref={endRef} aria-hidden="true" />
      </div>
    </Dialog>
  );
};

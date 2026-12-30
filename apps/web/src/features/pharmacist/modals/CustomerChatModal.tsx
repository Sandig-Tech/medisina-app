import React, { useState } from 'react';
import { ChatMessage } from '../../../store/medisinaStore';
import { useChatAutoScroll } from '../../../hooks/useChatAutoScroll';
import { CHAT_QUICK_REPLIES } from '../formConstants';
import { ActiveCustomerChat } from '../types';
import { motion } from 'motion/react';
import { enterMotion, overlayMotion, sheetMotion } from '../../../lib/motion';

interface CustomerChatModalProps {
  customer: ActiveCustomerChat;
  messages: ChatMessage[];
  threadLoading: boolean;
  onSendMessage: (customerId: string, text: string) => void;
  onClose: () => void;
}

/** Accessible per-customer chat modal scoped to the active conversation thread. */
export const CustomerChatModal: React.FC<CustomerChatModalProps> = ({
  customer,
  messages,
  threadLoading,
  onSendMessage,
  onClose,
}) => {
  const [chatInput, setChatInput] = useState('');
  const chatScrollRef = useChatAutoScroll(messages);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendMessage(customer.customerId, chatInput);
    setChatInput('');
  };

  return (
    <motion.div {...overlayMotion}
      role="dialog"
      aria-modal="true"
      aria-label={`Chat with ${customer.customerName}`}
      onClick={onClose}
      className="fixed inset-0 z-40 bg-on-surface/60 flex items-center justify-center p-page-margin"
    >
      <motion.div {...sheetMotion}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
      >
        <div className="flex items-start justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-sm">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <h3 className="font-headline text-headline-md text-on-surface truncate">
                {customer.customerName}
              </h3>
            </div>
            <p className="font-body text-label-sm text-on-surface-variant truncate mt-0.5">
              {customer.contextLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customer chat"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md bg-surface-container text-on-surface hover:bg-surface-container-high shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div ref={chatScrollRef} className="flex flex-col gap-gutter-xs max-h-[240px] overflow-y-auto pr-gutter-xs" aria-live="polite">
          {messages.length === 0 ? (
            <p role="status" className="font-body text-body-md text-on-surface-variant text-center py-gutter-lg">
              {threadLoading ? 'Loading messages…' : 'No messages yet. Send a quick update below.'}
            </p>
          ) : (
            messages.map((msg) => {
              const isSelf = msg.isSelf;
              return (
                <motion.div {...enterMotion}
                  key={msg.id}
                  className={`rounded-md p-gutter-sm max-w-[85%] ${
                    isSelf
                      ? 'bg-primary text-on-primary self-end'
                      : 'bg-surface-container-low text-on-surface self-start'
                  }`}
                >
                  <p className="font-body text-body-md">{msg.text}</p>
                  <span
                    className={`font-mono text-mono-sm ${
                      isSelf ? 'text-on-primary-container' : 'text-on-surface-variant'
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </motion.div>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap gap-gutter-xs" aria-label="Quick replies">
          {CHAT_QUICK_REPLIES.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setChatInput(chip)}
              className="min-h-[36px] px-gutter-sm py-gutter-xs rounded-DEFAULT bg-surface-container border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-high transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-gutter-sm">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder={`Reply to ${customer.customerName}...`}
            className="flex-1 min-h-[44px] px-gutter-md rounded-md bg-surface-container-low border border-outline-variant text-body-md text-on-surface"
          />
          <button
            type="submit"
            className="min-h-[44px] px-gutter-md rounded-md bg-primary text-on-primary font-label text-label-sm whitespace-nowrap shrink-0"
          >
            Send
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
};

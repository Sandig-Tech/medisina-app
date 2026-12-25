import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { dedupeMessages, threadKey } from '../../store/mappers';
import type { ChatMessage, ThreadTarget } from '../../store/types';

export type ThreadStatusFilter = 'all' | 'open' | 'closed';
export type ThreadSortOrder = 'recent' | 'oldest';

export interface ThreadSummary {
  key: string;
  target: ThreadTarget;
  title: string;
  subtitle: string;
  lastActivityMs: number;
  closed: boolean;
  closedByLabel?: string;
}

/** Pure filter + sort helper so ordering behavior stays unit-testable. */
export function filterAndSortThreads(
  items: ThreadSummary[],
  statusFilter: ThreadStatusFilter,
  sortOrder: ThreadSortOrder
): ThreadSummary[] {
  const filtered = items.filter((item) => {
    if (statusFilter === 'open') return !item.closed;
    if (statusFilter === 'closed') return item.closed;
    return true;
  });
  return [...filtered].sort((a, b) =>
    sortOrder === 'recent' ? b.lastActivityMs - a.lastActivityMs : a.lastActivityMs - b.lastActivityMs
  );
}

interface ChatThreadListProps {
  items: ThreadSummary[];
  threads: Record<string, ChatMessage[]>;
  placeholder: string;
  emptyText: string;
  canClose: boolean;
  initialExpandedKey?: string | null;
  quickReplies?: readonly string[];
  onExpand: (target: ThreadTarget) => void;
  onSend: (target: ThreadTarget, text: string) => void;
  onCloseThread?: (target: ThreadTarget) => Promise<boolean> | void;
}

/**
 * Collapsible multi-thread chat accordion (mobile-first 390px).
 * Cards start minimized; clicking expands, lazy-loads messages, and optionally
 * lets staff/drivers close the conversation.
 */
export const ChatThreadList: React.FC<ChatThreadListProps> = ({
  items,
  threads,
  placeholder,
  emptyText,
  canClose,
  initialExpandedKey = null,
  quickReplies,
  onExpand,
  onSend,
  onCloseThread,
}) => {
  const [statusFilter, setStatusFilter] = useState<ThreadStatusFilter>('all');
  const [sortOrder, setSortOrder] = useState<ThreadSortOrder>('recent');
  const [expandedKey, setExpandedKey] = useState<string | null>(initialExpandedKey);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [closingKey, setClosingKey] = useState<string | null>(null);
  const sortSelectId = useId();
  const lastAutoExpandedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!initialExpandedKey) {
      lastAutoExpandedRef.current = null;
      return;
    }
    if (lastAutoExpandedRef.current === initialExpandedKey) return;
    const match = items.find((item) => item.key === initialExpandedKey);
    if (match) {
      lastAutoExpandedRef.current = initialExpandedKey;
      setExpandedKey(initialExpandedKey);
      onExpand(match.target);
    }
  }, [initialExpandedKey, items, onExpand]);

  const visibleItems = useMemo(
    () => filterAndSortThreads(items, statusFilter, sortOrder),
    [items, statusFilter, sortOrder]
  );

  const toggle = (item: ThreadSummary) => {
    if (expandedKey === item.key) {
      setExpandedKey(null);
      return;
    }
    setExpandedKey(item.key);
    onExpand(item.target);
  };

  const handleSubmit = (event: React.FormEvent, item: ThreadSummary) => {
    event.preventDefault();
    const text = (drafts[item.key] ?? '').trim();
    if (!text || item.closed) return;
    onSend(item.target, text);
    setDrafts((prev) => ({ ...prev, [item.key]: '' }));
  };

  const handleClose = async (item: ThreadSummary) => {
    if (!onCloseThread || item.closed || closingKey === item.key) return;
    setClosingKey(item.key);
    try {
      await onCloseThread(item.target);
    } finally {
      setClosingKey((prev) => (prev === item.key ? null : prev));
    }
  };

  return (
    <div className="flex flex-col gap-gutter-sm min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
        <div className="flex items-center gap-1" role="tablist" aria-label="Filter chats by status">
          {([
            ['all', 'All'],
            ['open', 'Open'],
            ['closed', 'Closed'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={statusFilter === id}
              onClick={() => setStatusFilter(id)}
              className={`min-h-[44px] px-gutter-sm rounded-full border font-label text-label-sm transition-colors ${
                statusFilter === id
                  ? 'bg-primary-container border-primary text-on-primary-container'
                  : 'bg-surface-container-lowest border-outline-variant text-on-surface-variant'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="sr-only" htmlFor={sortSelectId}>Sort conversations</label>
        <select
          id={sortSelectId}
          value={sortOrder}
          onChange={(event) => setSortOrder(event.target.value as ThreadSortOrder)}
          aria-label="Sort conversations"
          className="min-h-[44px] rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-sm text-on-surface"
        >
          <option value="recent">Most recent</option>
          <option value="oldest">Oldest</option>
        </select>
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center">
          <p className="font-body text-body-md text-on-surface-variant">
            {items.length === 0 ? emptyText : `No ${statusFilter} conversations.`}
          </p>
        </div>
      ) : (
        visibleItems.map((item) => {
          const isExpanded = expandedKey === item.key;
          const key = threadKey(item.target);
          const messages = dedupeMessages(threads[key] ?? []);
          const draft = drafts[item.key] ?? '';

          return (
            <article
              key={item.key}
              className={`rounded-md border overflow-hidden min-w-0 transition-colors ${
                isExpanded
                  ? 'bg-surface-container-lowest border-primary'
                  : item.closed
                    ? 'bg-surface-container-low border-outline-variant'
                    : 'bg-surface-container-lowest border-outline-variant'
              }`}
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => toggle(item)}
                className="w-full p-gutter-md flex items-center justify-between gap-gutter-sm text-left min-h-[56px] min-w-0 hover:bg-surface-container-low/60 transition-colors"
              >
                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                  <span
                    className={`font-headline text-title-md truncate ${
                      item.closed ? 'text-on-surface-variant' : 'text-on-surface'
                    }`}
                  >
                    {item.title}
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-variant truncate tabular-nums">
                    {item.subtitle}
                  </span>
                </div>
                <div className="flex items-center gap-gutter-xs shrink-0">
                  <span
                    className={`px-gutter-sm py-0.5 rounded-DEFAULT font-label text-label-sm whitespace-nowrap ${
                      item.closed
                        ? 'bg-surface-container text-on-surface-variant'
                        : 'bg-success-container text-on-success-container'
                    }`}
                  >
                    {item.closed ? 'Closed' : 'Open'}
                  </span>
                  <span
                    className="material-symbols-outlined text-title-md text-on-surface-variant"
                    aria-hidden="true"
                  >
                    {isExpanded ? 'expand_less' : 'expand_more'}
                  </span>
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
                  {canClose && !item.closed && onCloseThread && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={closingKey === item.key}
                        onClick={() => void handleClose(item)}
                        className="min-h-[44px] px-gutter-sm rounded-DEFAULT bg-error-container text-on-error-container font-label text-label-sm disabled:opacity-60"
                      >
                        {closingKey === item.key ? 'Closing…' : 'Close chat'}
                      </button>
                    </div>
                  )}

                  <div
                    role="log"
                    aria-live="polite"
                    className="flex flex-col gap-gutter-xs max-h-[240px] overflow-y-auto pr-gutter-xs bg-surface-container-low rounded-DEFAULT p-gutter-sm"
                  >
                    {messages.length === 0 ? (
                      <p className="font-body text-label-sm text-on-surface-variant">
                        No messages yet.
                      </p>
                    ) : (
                      messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`rounded-md p-gutter-sm max-w-[85%] break-words ${
                            msg.isSelf
                              ? 'bg-primary text-on-primary self-end'
                              : 'bg-surface-container-lowest border border-outline-variant text-on-surface self-start'
                          }`}
                        >
                          <p className="font-body text-body-md">{msg.text}</p>
                          <span
                            className={`font-mono text-[10px] ${
                              msg.isSelf ? 'text-primary-container' : 'text-on-surface-variant'
                            }`}
                          >
                            {msg.timestamp}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  {!item.closed && quickReplies && quickReplies.length > 0 && (
                    <div className="flex flex-wrap gap-gutter-xs" aria-label="Quick replies">
                      {quickReplies.map((reply) => (
                        <button
                          key={reply}
                          type="button"
                          onClick={() => onSend(item.target, reply)}
                          className="min-h-[44px] rounded-full border border-outline-variant bg-surface-container-low px-gutter-sm font-label text-label-sm text-on-surface text-left"
                        >
                          {reply}
                        </button>
                      ))}
                    </div>
                  )}

                  {item.closed ? (
                    <p
                      role="status"
                      className="rounded-md bg-surface-container px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant"
                    >
                      Conversation closed{item.closedByLabel ? ` by ${item.closedByLabel}` : ''}. Read-only history.
                    </p>
                  ) : (
                    <form
                      onSubmit={(event) => handleSubmit(event, item)}
                      className="flex items-center gap-gutter-sm pt-gutter-xs"
                    >
                      <input
                        type="text"
                        value={draft}
                        onChange={(event) =>
                          setDrafts((prev) => ({ ...prev, [item.key]: event.target.value }))
                        }
                        placeholder={placeholder}
                        aria-label={placeholder}
                        className="flex-1 min-w-0 min-h-[44px] px-gutter-md rounded-md bg-surface-container-low border border-outline-variant text-body-md text-on-surface"
                      />
                      <button
                        type="submit"
                        disabled={!draft.trim()}
                        className="min-h-[44px] px-gutter-md rounded-md bg-primary text-on-primary font-label text-label-sm whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        Send
                      </button>
                    </form>
                  )}
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  );
};

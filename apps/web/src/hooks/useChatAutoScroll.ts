import { useEffect, useRef } from 'react';

/** Scroll a chat's message list to its newest message when the thread advances. */
export function useChatAutoScroll(messages: readonly { id: string }[]) {
  const containerRef = useRef<HTMLDivElement>(null);
  const latestMessageId = messages.at(-1)?.id;

  useEffect(() => {
    const container = containerRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [latestMessageId]);

  return containerRef;
}

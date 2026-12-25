import React, { useMemo } from 'react';
import { formatOrderNumber } from '../../lib/format';
import { threadKey } from '../../store/mappers';
import type { ChatMessage, ResetaOrder, ThreadTarget } from '../../store/types';
import { ChatThreadList, type ThreadSummary } from '../shared/ChatThreadList';

const DRIVER_QUICK_REPLIES = [
  'I’m heading to the botica to pick up your order.',
  'I’ve picked up your order and am on my way.',
  'There’s a delay. I’ll send another update soon.',
] as const;

interface ChatTabProps {
  orders: ResetaOrder[];
  threads: Record<string, ChatMessage[]>;
  threadClosed: Record<string, string | null>;
  initialExpandedKey?: string | null;
  onExpand: (target: ThreadTarget) => void;
  onSend: (target: ThreadTarget, text: string) => void;
  onCloseThread: (target: ThreadTarget) => Promise<boolean>;
}

export const ChatTab: React.FC<ChatTabProps> = ({
  orders,
  threads,
  threadClosed,
  initialExpandedKey = null,
  onExpand,
  onSend,
  onCloseThread,
}) => {
  const items = useMemo<ThreadSummary[]>(
    () =>
      orders
        .filter((order) => order.driverAssigned || order.deliveryStep === 4)
        .map((order) => {
          const target: ThreadTarget = {
            kind: 'order',
            orderId: order.id,
            channel: 'driver_to_customer',
          };
          const key = threadKey(target);
          const closedAt = threadClosed[key] ?? order.driverChatClosedAt ?? null;
          return {
            key,
            target,
            title: `${order.shortMed || order.medSummary} · ${order.caregiverName || order.patientName || 'Customer'}`,
            subtitle: `${formatOrderNumber(order.orderNumber)} · ${order.deliveryStep === 4 ? 'Delivered' : 'Active run'}`,
            lastActivityMs: order.createdAt,
            closed: Boolean(closedAt),
            closedByLabel: 'rider',
          };
        }),
    [orders, threadClosed]
  );

  return (
    <div role="tabpanel" className="mt-gutter-lg flex flex-col gap-gutter-md">
      <ChatThreadList
        items={items}
        threads={threads}
        placeholder="Update customer..."
        emptyText="Accept a delivery to open its customer chat."
        canClose
        initialExpandedKey={initialExpandedKey}
        quickReplies={DRIVER_QUICK_REPLIES}
        onExpand={onExpand}
        onSend={onSend}
        onCloseThread={onCloseThread}
      />
    </div>
  );
};

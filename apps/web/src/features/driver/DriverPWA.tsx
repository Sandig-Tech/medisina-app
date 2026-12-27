import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ClipboardList,
  History,
  MessageSquare,
  Route,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import {
  threadKey,
  useMedisina,
  type ThreadTarget,
} from '../../store/medisinaStore';
import { useThreadRealtime } from '../../hooks/useThreadRealtime';
import { ActiveRunTab } from './ActiveRunTab';
import { ChatTab } from './ChatTab';
import { DriverHeader } from './DriverHeader';
import { QueueTab } from './QueueTab';
import { DriverProfilePanel } from './DriverProfilePanel';
import { WithdrawRunModal } from './WithdrawRunModal';
import { BottomNavigation } from '../shared/BottomNavigation';
import { ActivityHistory } from '../shared/ActivityHistory';
import { EmptyState } from '../shared/EmptyState';
import { CardSkeletonList } from '../shared/Skeleton';
import { Toast } from '../shared/Toast';
import { buildPinRequestMessage, PIN_REQUEST_COOLDOWN_SECONDS } from './constants';

const MAX_DELIVERY_PIN_ATTEMPTS = 5;
const DELIVERY_PIN_LOCKOUT_MS = 30_000;

type DriverTab = 'run' | 'queue' | 'history' | 'chat';
type DeliveryPinAttempt = { attempts: number; lockedUntil: number | null };

export const DriverPWA: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const auth = useAuth();
  const {
    loading,
    error,
    refresh,
    resetaOrders,
    activeOrderId,
    driverQueue,
    threads,
    advanceDeliveryStep,
    confirmDelivery,
    acceptQueueTicket,
    declineQueueTicket,
    withdrawActiveRun,
    activateQueueTicket,
    loadThread,
    sendThreadMessage,
  } = useMedisina();
  const driverName = auth.state.status === 'signedIn' ? auth.state.profile.name : '';

  const [activeTab, setActiveTab] = useState<DriverTab | 'profile'>('queue');
  const [chatInput, setChatInput] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [deliveryPin, setDeliveryPin] = useState('');
  const [withdrawalOrderId, setWithdrawalOrderId] = useState<string | null>(null);
  const [selectedChatOrderId, setSelectedChatOrderId] = useState('');
  const [pinError, setPinError] = useState<{ orderId: string; message: string } | null>(null);
  const [pinAttemptsByOrder, setPinAttemptsByOrder] = useState<
    Record<string, DeliveryPinAttempt>
  >({});
  const [pinRequestLockedUntilByOrder, setPinRequestLockedUntilByOrder] = useState<
    Record<string, number>
  >({});
  const [now, setNow] = useState(() => Date.now());

  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
      toastTimerRef.current = null;
    }, 2800);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const activeOrder = useMemo(
    () => resetaOrders.find((order) => order.id === activeOrderId),
    [resetaOrders, activeOrderId]
  );
  const activeRuns = useMemo(() => driverQueue.filter((ticket) => ticket.accepted), [driverQueue]);
  const cashToCollect = useMemo(() => {
    const activeIds = new Set(activeRuns.map((run) => run.id));
    return resetaOrders
      .filter((order) => activeIds.has(order.id) && order.deliveryStep < 4 && /cash|cod/i.test(order.paymentNote))
      .reduce((sum, order) => sum + order.totalPrice, 0);
  }, [activeRuns, resetaOrders]);
  const activeRunOrders = useMemo(
    () =>
      activeRuns.flatMap((ticket) => {
        const order = resetaOrders.find((candidate) => candidate.id === ticket.id);
        return order ? [order] : [];
      }),
    [activeRuns, resetaOrders]
  );
  const selectedChatOrder = useMemo(
    () =>
      activeRunOrders.find((order) => order.id === selectedChatOrderId) ??
      activeRunOrders.find((order) => order.id === activeOrderId) ??
      activeRunOrders[0],
    [activeRunOrders, selectedChatOrderId, activeOrderId]
  );
  const withdrawalOrder = useMemo(
    () => resetaOrders.find((order) => order.id === withdrawalOrderId),
    [resetaOrders, withdrawalOrderId]
  );

  const chatTarget = useMemo<ThreadTarget | null>(
    () =>
      selectedChatOrder
        ? { kind: 'order', orderId: selectedChatOrder.id, channel: 'driver_to_customer' }
        : null,
    [selectedChatOrder]
  );
  const driverMessages = chatTarget ? (threads[threadKey(chatTarget)] ?? []) : [];

  useThreadRealtime(activeTab === 'chat' ? chatTarget : null);

  useEffect(() => {
    if (activeTab === 'chat' && chatTarget) void loadThread(chatTarget);
  }, [activeTab, chatTarget, loadThread]);

  useEffect(() => {
    if (
      !Object.values(pinAttemptsByOrder).some((attempt) => attempt.lockedUntil !== null) &&
      !Object.values(pinRequestLockedUntilByOrder).some((lockedUntil) => lockedUntil > Date.now())
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      const currentTime = Date.now();
      setNow(currentTime);
      setPinAttemptsByOrder((previous) => {
        let changed = false;
        const next = { ...previous };
        Object.entries(previous).forEach(([orderId, attempt]) => {
          if (attempt.lockedUntil !== null && attempt.lockedUntil <= currentTime) {
            next[orderId] = { attempts: 0, lockedUntil: null };
            changed = true;
          }
        });
        return changed ? next : previous;
      });
      setPinRequestLockedUntilByOrder((previous) => {
        let changed = false;
        const next = { ...previous };
        Object.entries(previous).forEach(([orderId, lockedUntil]) => {
          if (lockedUntil <= currentTime) {
            delete next[orderId];
            changed = true;
          }
        });
        return changed ? next : previous;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [pinAttemptsByOrder, pinRequestLockedUntilByOrder]);

  const activePinAttempt = activeOrder
    ? (pinAttemptsByOrder[activeOrder.id] ?? { attempts: 0, lockedUntil: null })
    : { attempts: 0, lockedUntil: null };
  const remainingPinAttempts = Math.max(
    0,
    MAX_DELIVERY_PIN_ATTEMPTS - activePinAttempt.attempts
  );
  const lockedUntil = activePinAttempt.lockedUntil;
  const isPinLocked = lockedUntil !== null && now < lockedUntil;
  const remainingLockSeconds =
    isPinLocked && lockedUntil !== null ? Math.ceil((lockedUntil - now) / 1000) : 0;
  const pinRequestLockedUntil = activeOrder
    ? (pinRequestLockedUntilByOrder[activeOrder.id] ?? null)
    : null;
  const isPinRequestLocked = pinRequestLockedUntil !== null && now < pinRequestLockedUntil;
  const pinRequestRemainingSeconds =
    isPinRequestLocked && pinRequestLockedUntil !== null
      ? Math.ceil((pinRequestLockedUntil - now) / 1000)
      : 0;

  useEffect(() => {
    setDeliveryPin('');
    setPinError(null);
  }, [activeOrder?.id]);

  const stepLabel = useMemo(() => {
    switch (activeOrder?.deliveryStep) {
      case 1:
        return 'Step 1 of 4 · Assigned';
      case 2:
        return 'Step 2 of 4 · Picked Up';
      case 3:
        return 'Step 3 of 4 · In Transit';
      case 4:
        return 'Step 4 of 4 · Delivered';
      default:
        return 'Step 2 of 4 · Picked Up';
    }
  }, [activeOrder?.deliveryStep]);

  const advanceButtonLabel = useMemo(() => {
    switch (activeOrder?.deliveryStep) {
      case 1:
        return 'Confirm Pickup';
      case 2:
        return 'Mark In Transit';
      case 3:
        return 'Complete Delivery';
      case 4:
        return 'Delivery Completed';
      default:
        return 'Mark In Transit';
    }
  }, [activeOrder?.deliveryStep]);

  const handleAdvanceStep = async () => {
    if (!activeOrder || activeOrder.deliveryStep >= 3) return;
    const nextStep = activeOrder.deliveryStep + 1;
    const ok = await advanceDeliveryStep();
    if (!ok) return;
    if (nextStep === 2) {
      showToast(`Order ${activeOrder.orderNumber} picked up from botica`);
    } else if (nextStep === 3) {
      showToast('Customer notified: Rider in transit');
    }
  };

  const handleConfirmDelivery = async () => {
    if (!activeOrder || activeOrder.deliveryStep !== 3 || isPinLocked) return;

    const ok = await confirmDelivery(activeOrder.id, deliveryPin);
    if (ok) {
      setDeliveryPin('');
      setPinError(null);
      setPinAttemptsByOrder((previous) => ({
        ...previous,
        [activeOrder.id]: { attempts: 0, lockedUntil: null },
      }));
      showToast(`Order ${activeOrder.orderNumber} delivered!`);
      return;
    }

    setPinError({
      orderId: activeOrder.id,
      message: 'Delivery PIN not verified. Ask the customer for it and try again.',
    });
    showToast('Delivery PIN not verified. Try again.');
    setNow(Date.now());
    setPinAttemptsByOrder((previous) => {
      const attempt = previous[activeOrder.id];
      const expired =
        attempt?.lockedUntil !== null &&
        attempt?.lockedUntil !== undefined &&
        attempt.lockedUntil <= Date.now();
      const attempts = (expired ? 0 : (attempt?.attempts ?? 0)) + 1;
      return {
        ...previous,
        [activeOrder.id]: {
          attempts,
          lockedUntil:
            attempts >= MAX_DELIVERY_PIN_ATTEMPTS
              ? Date.now() + DELIVERY_PIN_LOCKOUT_MS
              : null,
        },
      };
    });
  };

  const handleAskCustomerForPin = () => {
    if (!activeOrder || activeOrder.deliveryStep !== 3 || isPinRequestLocked) return;
    const target: ThreadTarget = {
      kind: 'order',
      orderId: activeOrder.id,
      channel: 'driver_to_customer',
    };
    void sendThreadMessage(target, buildPinRequestMessage(driverName, activeOrder.orderNumber));
    setPinRequestLockedUntilByOrder((previous) => ({
      ...previous,
      [activeOrder.id]: Date.now() + PIN_REQUEST_COOLDOWN_SECONDS * 1000,
    }));
    setNow(Date.now());
    showToast('Pickup PIN reminder sent to customer.');
  };

  const handleSendChat = (event: React.FormEvent) => {
    event.preventDefault();
    if (!chatInput.trim()) return;
    if (chatTarget) void sendThreadMessage(chatTarget, chatInput);
    setChatInput('');
  };

  const handleWithdrawRun = async (orderId: string, reason: string) => {
    const order = resetaOrders.find((candidate) => candidate.id === orderId);
    if (!order?.driverAssigned || order.deliveryStep !== 1) return false;
    const withdrawn = await withdrawActiveRun(orderId, reason);
    if (withdrawn) {
      setWithdrawalOrderId(null);
      setActiveTab('queue');
      setSelectedChatOrderId((current) => (current === orderId ? '' : current));
      showToast(`${order.orderNumber} returned to the queue.`);
    }
    return withdrawn;
  };

  const handleSendQuickReply = (message: string) => {
    if (chatTarget) void sendThreadMessage(chatTarget, message);
  };

  return (
    <section aria-label="Driver and Delivery PWA" className="flex flex-col gap-gutter-lg">
      <DriverHeader
        name={driverName}
        deliveryStep={activeOrder?.deliveryStep}
        activeRunsCount={activeRuns.length}
        cashToCollect={cashToCollect}
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-gutter-sm rounded-lg border border-error/25 bg-error-container px-gutter-md py-gutter-sm"
        >
          <span className="flex items-center gap-2 font-label text-label-sm text-on-error-container">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => void refresh()}
            className="min-h-[44px] shrink-0 rounded-md border border-error/30 bg-surface-container-lowest px-gutter-md font-label text-label-sm text-error hover:bg-error-container"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <CardSkeletonList count={3} label="Loading your deliveries…" />
      ) : (
        <>
          {activeTab === 'run' &&
            (activeOrder ? (
              <ActiveRunTab
                activeOrder={activeOrder}
                activeRuns={activeRuns}
                stepLabel={stepLabel}
                advanceButtonLabel={advanceButtonLabel}
                deliveryPin={deliveryPin}
                isPinLocked={isPinLocked}
                pinError={pinError}
                remainingLockSeconds={remainingLockSeconds}
                isPinRequestLocked={isPinRequestLocked}
                pinRequestRemainingSeconds={pinRequestRemainingSeconds}
                remainingPinAttempts={remainingPinAttempts}
                onDeliveryPinChange={(value) => {
                  setDeliveryPin(value);
                  setPinError(null);
                }}
                onConfirmDelivery={handleConfirmDelivery}
                onAskCustomerForPin={handleAskCustomerForPin}
                onAdvanceStep={handleAdvanceStep}
                onOpenChat={() => {
                  if (activeOrder) setSelectedChatOrderId(activeOrder.id);
                  setActiveTab('chat');
                }}
                onSelectActiveRun={activateQueueTicket}
                onWithdrawRun={() => {
                  if (activeOrder) setWithdrawalOrderId(activeOrder.id);
                }}
              />
            ) : (
              <EmptyState
                icon={Route}
                title="No active delivery"
                description="Accept an eligible delivery from your queue to start a trip."
                action={
                  <button
                    type="button"
                    onClick={() => setActiveTab('queue')}
                    className="min-h-[44px] rounded-md bg-primary px-gutter-lg font-label text-label-sm text-on-primary hover:bg-primary-hover"
                  >
                    View delivery queue
                  </button>
                }
              />
            ))}

          {activeTab === 'queue' && (
            <QueueTab
              driverQueue={driverQueue}
              onAccept={acceptQueueTicket}
              onActivate={(ticketId) => {
                activateQueueTicket(ticketId);
                setActiveTab('run');
              }}
              onDecline={declineQueueTicket}
              onWithdraw={setWithdrawalOrderId}
              onToast={showToast}
              onOpenRun={() => setActiveTab('run')}
            />
          )}

          {activeTab === 'history' && (
            <ActivityHistory role="driver" orders={resetaOrders} />
          )}

          {activeTab === 'chat' && (
            <ChatTab
              activeOrder={selectedChatOrder}
              activeOrders={activeRunOrders}
              driverMessages={driverMessages}
              chatInput={chatInput}
              onChatInputChange={setChatInput}
              onSendChat={handleSendChat}
              onSendQuickReply={handleSendQuickReply}
              onSelectOrder={(orderId) => {
                setSelectedChatOrderId(orderId);
                setChatInput('');
              }}
              onOpenRun={() => {
                if (selectedChatOrder) activateQueueTicket(selectedChatOrder.id);
                setActiveTab('run');
              }}
            />
          )}

          {activeTab === 'profile' && (
            <DriverProfilePanel
              name={driverName}
              orders={resetaOrders}
              activeRuns={activeRuns}
              onLogout={onLogout}
            />
          )}
        </>
      )}

      <BottomNavigation
        ariaLabel="Driver navigation"
        activeId={activeTab}
        items={[
          { id: 'queue', label: 'Jobs', icon: ClipboardList, badge: driverQueue.length },
          { id: 'run', label: 'Trip', icon: Route },
          { id: 'history', label: 'History', icon: History },
          { id: 'chat', label: 'Chats', icon: MessageSquare },
          { id: 'profile', label: 'Profile', icon: UserRound },
        ]}
        onSelect={setActiveTab}
      />

      <Toast message={toastMsg} />

      {withdrawalOrder && (
        <WithdrawRunModal
          orderNumber={withdrawalOrder.orderNumber}
          error={error}
          onClose={() => setWithdrawalOrderId(null)}
          onConfirm={(reason) => handleWithdrawRun(withdrawalOrder.id, reason)}
        />
      )}
    </section>
  );
};

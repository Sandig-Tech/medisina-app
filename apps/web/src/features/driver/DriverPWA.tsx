import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import {
  threadKey,
  useMedisina,
  type ThreadTarget,
} from '../../store/medisinaStore';
import { ActiveRunTab } from './ActiveRunTab';
import { ChatTab } from './ChatTab';
import { DriverHeader } from './DriverHeader';
import { QueueTab } from './QueueTab';
import { DriverProfilePanel } from './DriverProfilePanel';
import { WithdrawRunModal } from './WithdrawRunModal';
import { BottomNavigation } from '../shared/BottomNavigation';
import { deliveryConfirmationState } from '../../store/deliveryConfirmation';

const MAX_DELIVERY_PIN_ATTEMPTS = 5;
const DELIVERY_PIN_LOCKOUT_MS = 30_000;

type DriverTab = 'run' | 'queue' | 'chat';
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
    requestCustomerConfirmation,
    refreshDriverOrders,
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
  const [requestingConfirmationOrderId, setRequestingConfirmationOrderId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const previousPendingConfirmationIds = React.useRef<Set<string>>(new Set());

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const activeOrder = useMemo(
    () => resetaOrders.find((order) => order.id === activeOrderId),
    [resetaOrders, activeOrderId]
  );
  const activeRuns = useMemo(() => driverQueue.filter((ticket) => ticket.accepted), [driverQueue]);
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

  const pendingConfirmationOrder = useMemo(
    () => resetaOrders.find((order) =>
      order.driverAssigned &&
      order.deliveryStep === 3 &&
      deliveryConfirmationState(order.confirmationRequestedAt, order.confirmedAt, now) === 'pending'
    ),
    [resetaOrders, now]
  );

  useEffect(() => {
    if (!pendingConfirmationOrder) return;
    const intervalId = window.setInterval(() => void refreshDriverOrders(), 10_000);
    return () => window.clearInterval(intervalId);
  }, [pendingConfirmationOrder?.id, refreshDriverOrders]);

  useEffect(() => {
    const currentIds = new Set(resetaOrders
      .filter((order) =>
        order.driverAssigned &&
        order.deliveryStep === 3 &&
        deliveryConfirmationState(order.confirmationRequestedAt, order.confirmedAt) === 'pending'
      )
      .map((order) => order.id));
    for (const previousId of previousPendingConfirmationIds.current) {
      if (currentIds.has(previousId)) continue;
      const completed = resetaOrders.find((order) =>
        order.id === previousId && order.deliveryStep === 4 && order.confirmationMethod === 'app'
      );
      if (completed) {
        const message = `${completed.orderNumber} confirmed by customer`;
        setToastMsg(message);
        window.setTimeout(() => setToastMsg((previous) => previous === message ? null : previous), 2600);
      }
    }
    previousPendingConfirmationIds.current = currentIds;
  }, [resetaOrders]);

  useEffect(() => {
    if (activeTab === 'chat' && chatTarget) void loadThread(chatTarget);
  }, [activeTab, chatTarget, loadThread]);

  useEffect(() => {
    if (
      !Object.values(pinAttemptsByOrder).some((attempt) => attempt.lockedUntil !== null)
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
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [pinAttemptsByOrder]);

  const activePinAttempt = activeOrder
    ? pinAttemptsByOrder[activeOrder.id] ?? { attempts: 0, lockedUntil: null }
    : { attempts: 0, lockedUntil: null };
  const remainingPinAttempts = Math.max(
    0,
    MAX_DELIVERY_PIN_ATTEMPTS - activePinAttempt.attempts
  );
  const lockedUntil = activePinAttempt.lockedUntil;
  const isPinLocked = lockedUntil !== null && now < lockedUntil;
  const remainingLockSeconds =
    isPinLocked && lockedUntil !== null ? Math.ceil((lockedUntil - now) / 1000) : 0;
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
    if (!ok) return; // state.error carries the API's reason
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
      const attempts = (expired ? 0 : attempt?.attempts ?? 0) + 1;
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

  const handleRequestCustomerConfirmation = async () => {
    if (!activeOrder || activeOrder.deliveryStep !== 3 || requestingConfirmationOrderId) return;
    setRequestingConfirmationOrderId(activeOrder.id);
    const requested = await requestCustomerConfirmation(activeOrder.id);
    setRequestingConfirmationOrderId(null);
    if (requested) showToast('Customer asked to confirm delivery in the app.');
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
      <section
        aria-label="Driver and Delivery PWA"
        className="relative flex min-h-[calc(100vh-9rem)] flex-col bg-surface sm:rounded-lg sm:border sm:border-outline-variant"
      >
        <DriverHeader name={driverName} deliveryStep={activeOrder?.deliveryStep} />

        <div className="flex-1 px-page-margin py-gutter-lg flex flex-col gap-gutter-lg pb-24">
          {loading && (
            <p role="status" className="text-center font-label text-label-sm text-on-surface-variant">
              Loading your deliveries…
            </p>
          )}
          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-gutter-sm rounded-md bg-error-container px-gutter-md py-gutter-sm"
            >
              <p className="font-label text-label-sm text-on-error-container">{error}</p>
              <button
                type="button"
                onClick={() => void refresh()}
                className="min-h-[32px] shrink-0 rounded-md border border-on-error-container/30 px-gutter-sm font-label text-label-sm text-on-error-container"
              >
                Retry
              </button>
            </div>
          )}
          <div>
            {activeTab === 'run' && (activeOrder ? (
              <ActiveRunTab
                activeOrder={activeOrder}
                activeRuns={activeRuns}
                stepLabel={stepLabel}
                advanceButtonLabel={advanceButtonLabel}
                deliveryPin={deliveryPin}
                isPinLocked={isPinLocked}
                pinError={pinError}
                remainingLockSeconds={remainingLockSeconds}
                confirmationPending={Boolean(
                  deliveryConfirmationState(activeOrder.confirmationRequestedAt, activeOrder.confirmedAt, now) === 'pending'
                )}
                requestingConfirmation={requestingConfirmationOrderId === activeOrder.id}
                remainingPinAttempts={remainingPinAttempts}
                onDeliveryPinChange={(value) => {
                  setDeliveryPin(value);
                  setPinError(null);
                }}
                onConfirmDelivery={handleConfirmDelivery}
                onRequestCustomerConfirmation={handleRequestCustomerConfirmation}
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
              <div className="mt-gutter-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center">
                <span className="material-symbols-outlined text-headline-lg text-primary" aria-hidden="true">route</span>
                <h3 className="mt-gutter-sm font-headline text-title-md text-on-surface">No active delivery</h3>
                <p className="mt-1 font-body text-body-md text-on-surface-variant">Accept an eligible delivery from your queue to start a trip.</p>
                <button type="button" onClick={() => setActiveTab('queue')} className="mt-gutter-md min-h-[44px] rounded-md bg-primary px-gutter-lg font-label text-label-sm text-on-primary">View delivery queue</button>
              </div>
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
            {activeTab === 'profile' && <DriverProfilePanel name={driverName} orders={resetaOrders} activeRuns={activeRuns} onLogout={onLogout} />}
          </div>
        </div>

        <BottomNavigation
          ariaLabel="Driver navigation"
          activeId={activeTab}
          items={[
            { id: 'queue', label: 'Queue', icon: 'inventory' , badge: driverQueue.length },
            { id: 'run', label: 'Active trip', icon: 'route' },
            { id: 'chat', label: 'Chats', icon: 'chat' },
            { id: 'profile', label: 'Profile', icon: 'person' },
          ]}
          onSelect={setActiveTab}
        />

        {toastMsg && (
          <div
            role="status"
            className="absolute bottom-4 left-4 right-4 z-30 bg-inverse-surface text-inverse-on-surface px-gutter-lg py-gutter-md rounded-md font-label text-label-sm text-center shadow-lg"
          >
            {toastMsg}
          </div>
        )}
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

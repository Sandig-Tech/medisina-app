import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { threadKey, useMedisina, type ThreadTarget } from '../../store/medisinaStore';
import { ActiveRunTab } from './ActiveRunTab';
import { ChatTab } from './ChatTab';
import {
  buildPinRequestMessage,
  PIN_REQUEST_COOLDOWN_SECONDS,
} from './constants';
import { DriverHeader } from './DriverHeader';
import { QueueTab } from './QueueTab';
import { DriverProfilePanel } from './DriverProfilePanel';
import { WithdrawRunModal } from './WithdrawRunModal';
import { BottomNavigation } from '../shared/BottomNavigation';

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
    threadClosed,
    advanceDeliveryStep,
    confirmDelivery,
    acceptQueueTicket,
    declineQueueTicket,
    withdrawActiveRun,
    activateQueueTicket,
    loadThread,
    sendThreadMessage,
    closeThread,
  } = useMedisina();
  const driverName = auth.state.status === 'signedIn' ? auth.state.profile.name : '';

  const [activeTab, setActiveTab] = useState<DriverTab | 'profile'>('queue');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const [deliveryPin, setDeliveryPin] = useState('');
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [pinError, setPinError] = useState<{ orderId: string; message: string } | null>(null);
  const [pinAttemptsByOrder, setPinAttemptsByOrder] = useState<
    Record<string, DeliveryPinAttempt>
  >({});
  const [pinRequestLockedUntilByOrder, setPinRequestLockedUntilByOrder] = useState<
    Record<string, number>
  >({});
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    setToastMsg(msg);
    toastTimeoutRef.current = window.setTimeout(() => {
      toastTimeoutRef.current = null;
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const activeOrder = useMemo(
    () => resetaOrders.find((order) => order.id === activeOrderId),
    [resetaOrders, activeOrderId]
  );
  const activeRuns = useMemo(() => driverQueue.filter((ticket) => ticket.accepted), [driverQueue]);

  // The customer conversation for the rider's own run (never a queue ticket).
  const driverTarget = useMemo<ThreadTarget | null>(
    () =>
      activeOrderId ? { kind: 'order', orderId: activeOrderId, channel: 'driver_to_customer' } : null,
    [activeOrderId]
  );

  const hasActiveLock =
    Object.values(pinAttemptsByOrder).some((attempt) => attempt.lockedUntil !== null) ||
    Object.values(pinRequestLockedUntilByOrder).some((lockedUntil) => lockedUntil > now);

  useEffect(() => {
    if (!hasActiveLock) return;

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
  }, [hasActiveLock]);

  const activePinAttempt = activeOrder
    ? pinAttemptsByOrder[activeOrder.id] ?? { attempts: 0, lockedUntil: null }
    : { attempts: 0, lockedUntil: null };
  const lockedUntil = activePinAttempt.lockedUntil;
  const isPinLocked = lockedUntil !== null && now < lockedUntil;
  const remainingLockSeconds =
    isPinLocked && lockedUntil !== null ? Math.ceil((lockedUntil - now) / 1000) : 0;
  const pinRequestLockedUntil = activeOrder
    ? pinRequestLockedUntilByOrder[activeOrder.id] ?? null
    : null;
  const isPinRequestLocked =
    pinRequestLockedUntil !== null && now < pinRequestLockedUntil;
  const pinRequestRemainingSeconds = isPinRequestLocked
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

  const handleAskCustomerForPin = () => {
    if (!activeOrder || !driverTarget || activeOrder.deliveryStep !== 3 || isPinRequestLocked) return;

    void sendThreadMessage(
      driverTarget,
      buildPinRequestMessage(driverName, activeOrder.orderNumber)
    );
    setPinRequestLockedUntilByOrder((previous) => ({
      ...previous,
      [activeOrder.id]: Date.now() + PIN_REQUEST_COOLDOWN_SECONDS * 1000,
    }));
    setNow(Date.now());
    showToast('PIN request sent to customer');
  };

  const handleWithdrawRun = async (reason: string) => {
    if (!activeOrder || activeOrder.deliveryStep !== 1) return false;
    const withdrawn = await withdrawActiveRun(activeOrder.id, reason);
    if (withdrawn) {
      setIsWithdrawOpen(false);
      setActiveTab('queue');
      showToast(`${activeOrder.orderNumber} returned to the queue.`);
    }
    return withdrawn;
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
                isPinRequestLocked={isPinRequestLocked}
                pinRequestRemainingSeconds={pinRequestRemainingSeconds}
                onDeliveryPinChange={(value) => {
                  setDeliveryPin(value);
                  setPinError(null);
                }}
                onConfirmDelivery={handleConfirmDelivery}
                onAskCustomerForPin={handleAskCustomerForPin}
                onAdvanceStep={handleAdvanceStep}
                onOpenChat={() => setActiveTab('chat')}
                onSelectActiveRun={activateQueueTicket}
                onWithdrawRun={() => setIsWithdrawOpen(true)}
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
                onActivate={activateQueueTicket}
                onDecline={declineQueueTicket}
                onToast={showToast}
                onOpenRun={() => setActiveTab('run')}
              />
            )}

            {activeTab === 'chat' && (
              <ChatTab
                orders={resetaOrders}
                threads={threads}
                threadClosed={threadClosed}
                initialExpandedKey={
                  activeOrder
                    ? threadKey({
                        kind: 'order',
                        orderId: activeOrder.id,
                        channel: 'driver_to_customer',
                      })
                    : null
                }
                onExpand={(target) => void loadThread(target)}
                onSend={(target, text) => void sendThreadMessage(target, text)}
                onCloseThread={closeThread}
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
        {isWithdrawOpen && activeOrder && (
          <WithdrawRunModal
            orderNumber={activeOrder.orderNumber}
            onClose={() => setIsWithdrawOpen(false)}
            onConfirm={handleWithdrawRun}
          />
        )}
      </section>
    );
  };

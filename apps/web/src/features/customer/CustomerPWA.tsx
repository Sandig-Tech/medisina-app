import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  threadKey,
  useMedisina,
  type CheckoutDetails,
  type StockItem,
  type ThreadTarget,
} from '../../store/medisinaStore';
import { HomePanel } from './HomePanel';
import { ProfilePanel } from './ProfilePanel';
import { BottomNavigation } from '../shared/BottomNavigation';
import { ChatThreadList, type ThreadSummary } from '../shared/ChatThreadList';
import { uploadImage } from '../../lib/api';
import { formatOrderNumber } from '../../lib/format';

type CustomerTab = 'home' | 'medicines' | 'reminders' | 'chats' | 'profile';
type ChatChannel = 'pharma' | 'driver';
type ProfileSection = 'details' | 'orders';

export const CustomerPWA: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const {
    loading,
    error,
    stockSearchLoading,
    refresh,
    seniorDiscount,
    setSeniorDiscount,
    searchQuery,
    setSearchQuery,
    stockItems,
    resetaOrders,
    pings,
    reminders,
    customerProfile,
    threads,
    threadClosed,
    pingBotica,
    createPreorder,
    markReminderTaken,
    snoozeReminder,
    loadThread,
    sendThreadMessage,
    updateCustomerProfile,
    addReminder,
  } = useMedisina();

  const [activeTab, setActiveTab] = useState<CustomerTab>('home');
  const [profileSection, setProfileSection] = useState<ProfileSection>('details');
  const [chatChannel, setChatChannel] = useState<ChatChannel>('pharma');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [initialChatKey, setInitialChatKey] = useState<string | null>(null);
  const [modalItem, setModalItem] = useState<StockItem | null>(null);
  const [preorderQty, setPreorderQty] = useState<number>(30);
  const [resetaFilename, setResetaFilename] = useState<string>('No prescription photo selected');
  /** Storage path returned by POST /uploads once the reseta photo is captured. */
  const [resetaUploadPath, setResetaUploadPath] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const [reminderMedName, setReminderMedName] = useState('');
  const [reminderSchedule, setReminderSchedule] = useState('');
  const [checkoutDetails, setCheckoutDetails] = useState<CheckoutDetails>({
    patientName: customerProfile.name,
    caregiverName: customerProfile.caregiverName,
    phone: customerProfile.phone,
    dropoffAddress: customerProfile.address,
    paymentNote: 'Cash on delivery',
  });

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!modalItem) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setModalItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalItem]);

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
    () => resetaOrders.find((order) => order.id === selectedOrderId) ?? resetaOrders[0],
    [resetaOrders, selectedOrderId]
  );

  const pharmacistThreadItems = useMemo<ThreadSummary[]>(() => {
    const orderThreads: ThreadSummary[] = resetaOrders.map((order) => {
      const target: ThreadTarget = {
        kind: 'order',
        orderId: order.id,
        channel: 'pharmacist_to_customer',
      };
      const key = threadKey(target);
      const closedAt = threadClosed[key] ?? order.pharmacistChatClosedAt ?? null;
      return {
        key,
        target,
        title: order.shortMed || order.medSummary,
        subtitle: `${formatOrderNumber(order.orderNumber)} · ${order.boticaName}`,
        lastActivityMs: order.createdAt,
        closed: Boolean(closedAt),
        closedByLabel: 'pharmacist',
      };
    });
    const pingThreads: ThreadSummary[] = pings.map((ping) => {
      const target: ThreadTarget = { kind: 'ping', pingId: ping.id };
      const key = threadKey(target);
      const closedAt = threadClosed[key] ?? ping.chatClosedAt ?? null;
      return {
        key,
        target,
        title: `Stock Ping · ${ping.medLabel}`,
        subtitle: `${ping.timeAgo} · Live stock request`,
        lastActivityMs: ping.createdAt,
        closed: Boolean(closedAt),
        closedByLabel: 'pharmacist',
      };
    });
    return [...orderThreads, ...pingThreads];
  }, [resetaOrders, pings, threadClosed]);

  const driverThreadItems = useMemo<ThreadSummary[]>(
    () =>
      resetaOrders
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
            title: order.shortMed || order.medSummary,
            subtitle: `${formatOrderNumber(order.orderNumber)} · ${order.deliveryStep === 4 ? 'Delivered' : 'Rider assigned'}`,
            lastActivityMs: order.createdAt,
            closed: Boolean(closedAt),
            closedByLabel: 'rider',
          };
        }),
    [resetaOrders, threadClosed]
  );

  const activeOrderStatusText = useMemo(() => {
    if (!activeOrder) return 'No active order';
    if (activeOrder.rxStatus === 'rejected') return 'Needs attention · Contact the pharmacy';
    if (activeOrder.rxStatus === 'needs_verification') return 'Waiting for pharmacy review';
    switch (activeOrder.deliveryStep) {
      case 1:
        return activeOrder.driverAssigned ? 'Rider assigned · Preparing pickup' : 'Pharmacy reviewed · Waiting for rider';
      case 2:
        return 'Picked up by rider';
      case 3:
        return 'Rider in transit';
      case 4:
        return 'Delivered · Completed';
    }
  }, [activeOrder]);

  const formatPrice = (base: number) => {
    const finalPrice = seniorDiscount ? base * 0.8 : base;
    return `₱${finalPrice.toFixed(2)}`;
  };

  const handleOpenModal = (item: StockItem) => {
    setModalItem(item);
    setPreorderQty(30);
    setResetaFilename('No prescription photo selected');
    setResetaUploadPath(null);
    setCheckoutDetails({
      patientName: customerProfile.name,
      caregiverName: customerProfile.caregiverName,
      phone: customerProfile.phone,
      dropoffAddress: customerProfile.address,
      paymentNote: 'Cash on delivery',
    });
  };

  const handleConfirmPreorder = async () => {
    if (!modalItem) return;
    if (!checkoutDetails.patientName.trim() || !checkoutDetails.phone.trim() || !checkoutDetails.dropoffAddress.trim()) {
      showToast('Enter the recipient, phone number, and delivery address.');
      return;
    }
    const created = await createPreorder(modalItem, preorderQty, {
      ...checkoutDetails,
      rxImageUrl: resetaUploadPath ?? undefined,
    });
    setModalItem(null);
    if (!created) return; // API rejected it — state.error carries the reason
    setSelectedOrderId(created.id);
    setResetaUploadPath(null);
    setActiveTab('profile');
    setProfileSection('orders');
    showToast(`Order ${created.orderNumber} sent to the pharmacy.`);
  };

  const handlePing = async (item: StockItem) => {
    const pingId = await pingBotica(item.id);
    if (!pingId) return; // API rejected it — state.error carries the reason
    // Land the customer straight into the new conversation with the botica.
    setChatChannel('pharma');
    setInitialChatKey(threadKey({ kind: 'ping', pingId }));
    setActiveTab('chats');
    showToast(`Ping sent to ${item.boticaName.split('—')[0].trim()}. Replies arrive here.`);
  };

  return (
    <section
      aria-label="Customer and Patient PWA"
      className="relative flex min-h-[calc(100vh-9rem)] flex-col bg-surface sm:rounded-lg sm:border sm:border-outline-variant"
    >
      {/* Sticky App Header */}
      <header className="sticky top-0 z-10 bg-surface-container-lowest border-b border-outline-variant px-page-margin py-gutter-md flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <div className="w-9 h-9 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              local_pharmacy
            </span>
          </div>
          <div className="min-w-0">
            <h2 className="font-headline text-title-md text-on-surface truncate">Medisina</h2>
            <p className="font-body text-label-sm text-on-surface-variant truncate">
              Browse verified pharmacy listings
            </p>
          </div>
        </div>
        <span
          role="status"
          className="shrink-0 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
            verified
          </span>
          <span>Patient PWA</span>
        </span>
      </header>

      {/* Main Content */}
      <div className="flex-1 px-page-margin py-gutter-lg flex flex-col gap-gutter-lg pb-24">
        {loading && (
          <p role="status" className="text-center font-label text-label-sm text-on-surface-variant">
            Loading your account…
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
        {/* Active Order Status-Strip */}
        {activeOrder && (
          <section
            aria-label="Active order status"
            className="bg-primary-container text-on-primary-container rounded-md p-gutter-md flex flex-col gap-gutter-sm"
          >
            <div className="flex items-start justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs min-w-0 flex-1">
                <div className="flex items-center gap-gutter-sm flex-wrap">
                  <span className="font-mono text-mono-sm text-primary bg-surface-container-lowest px-gutter-xs py-gutter-xs rounded-sm tabular-nums whitespace-nowrap">
                    {formatOrderNumber(activeOrder.orderNumber)}
                  </span>
                  <span className="font-label text-label-sm text-on-primary-container">
                    {activeOrderStatusText}
                  </span>
                </div>
                <p className="font-body text-body-md text-on-primary-container truncate">{activeOrder.shortMed}</p>
                {activeOrder.deliveryStep === 3 && activeOrder.pickupPin && (
                  <div className="mt-gutter-xs inline-flex flex-wrap items-center gap-gutter-sm rounded-md border border-primary/30 bg-surface-container-lowest px-gutter-md py-gutter-xs text-on-surface">
                    <span className="font-label text-label-sm text-on-surface-variant">Give this PIN to your rider</span>
                    <strong className="font-mono text-headline-sm tracking-widest text-primary tabular-nums">{activeOrder.pickupPin}</strong>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const targetChannel: ChatChannel = activeOrder.driverAssigned ? 'driver' : 'pharma';
                  setActiveTab('chats');
                  setChatChannel(targetChannel);
                  setInitialChatKey(
                    threadKey({
                      kind: 'order',
                      orderId: activeOrder.id,
                      channel: targetChannel === 'driver' ? 'driver_to_customer' : 'pharmacist_to_customer',
                    })
                  );
                }}
                aria-label="Message driver or pharmacist"
                className="inline-flex size-10 items-center justify-center rounded-md bg-primary text-on-primary shrink-0 hover:bg-primary/90 transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  chat
                </span>
              </button>
            </div>
            {resetaOrders.length > 1 && (
              <label className="flex w-full flex-col gap-gutter-xs rounded-md border border-primary/35 bg-surface-container-lowest px-gutter-sm py-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-variant">Selected order · {resetaOrders.length} total</span>
                <select
                  value={activeOrder.id}
                  onChange={(event) => {
                    setSelectedOrderId(event.target.value);
                  }}
                  aria-label={`Select delivery order, ${resetaOrders.length} total`}
                  className="w-full min-h-[44px] rounded-sm bg-surface-container-low px-gutter-sm font-label text-label-sm text-on-surface"
                >
                  {resetaOrders.map((order) => (
                    <option key={order.id} value={order.id}>{formatOrderNumber(order.orderNumber)} · {order.patientName}</option>
                  ))}
                </select>
              </label>
            )}
          </section>
        )}

        <aside
          role="note"
          className="bg-warning-container text-on-warning-container border border-outline-variant rounded-md p-gutter-md"
        >
          <p className="font-label text-label-sm">
            Orders, stock pings, and chats are sent to the pharmacy's system. Pharmacy staff must
            verify the original prescription and discount eligibility. Reminder actions are saved to
            your account but do not sound alarms yet.
          </p>
        </aside>

        <div>
          {activeTab === 'home' && (
            <HomePanel
              name={customerProfile.name}
              searchQuery={searchQuery}
              activeOrder={activeOrder}
              onSearchChange={setSearchQuery}
              onOpenMedicines={() => setActiveTab('medicines')}
              onOpenOrders={() => {
                setProfileSection('orders');
                setActiveTab('profile');
              }}
            />
          )}

          {/* Medicine search compares offers from every listed pharmacy. */}
          {activeTab === 'medicines' && (
            <div role="tabpanel" className="mt-gutter-lg flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-on-surface">
                    Search generic or brand
                  </span>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-gutter-md pointer-events-none"
                      aria-hidden="true"
                    >
                      search
                    </span>
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search medicine or brand"
                      className="w-full min-h-[48px] pl-10 pr-gutter-md rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </label>

                {/* Senior / PWD Discount Toggle */}
                <div className="flex items-center justify-between gap-gutter-sm bg-surface-container-low border border-outline-variant rounded-md px-gutter-md py-gutter-sm">
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <span
                      className="material-symbols-outlined text-title-md text-secondary shrink-0"
                      aria-hidden="true"
                    >
                      loyalty
                    </span>
                    <span className="font-label text-label-sm text-on-surface truncate">
                      Estimate senior discount (20%)
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={seniorDiscount}
                    onClick={() => setSeniorDiscount(!seniorDiscount)}
                    className={`min-h-[36px] px-gutter-md rounded-full font-label text-label-sm whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change ${
                      seniorDiscount
                        ? 'bg-secondary text-on-secondary'
                        : 'bg-surface-container-high text-on-surface-variant'
                    }`}
                  >
                    {seniorDiscount ? 'ON · -20%' : 'OFF'}
                  </button>
                </div>
              </div>

              {/* Nearby Boticas List */}
              <section aria-label="Nearby boticas" className="flex flex-col gap-gutter-md">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-headline text-headline-md text-on-surface">Nearby Boticas</h3>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Verified pharmacy listings
                  </span>
                </div>

                {stockSearchLoading ? (
                  <p role="status" className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center font-body text-body-md text-on-surface-variant">
                    Searching available stock…
                  </p>
                ) : stockItems.length === 0 ? (
                  <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg text-center flex flex-col gap-gutter-sm">
                    <p className="font-body text-body-md text-on-surface-variant">
                      {searchQuery.trim()
                        ? `No matching stock found for "${searchQuery}".`
                        : 'No stock listings are available yet.'}
                    </p>
                    {searchQuery.trim() && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="min-h-[44px] px-gutter-md rounded-md bg-primary text-on-primary font-label text-label-sm self-center"
                      >
                        Show all stock
                      </button>
                    )}
                  </div>
                ) : (
                  stockItems.map((item) => {
                    const isConfirmed = item.status === 'confirmed';
                    return (
                      <article
                        key={item.id}
                        className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                      >
                        <header className="flex items-start justify-between gap-gutter-sm">
                          <div className="flex flex-col gap-gutter-xs min-w-0">
                            <h4 className="font-headline text-title-md text-on-surface">
                              {item.boticaName}
                            </h4>
                            <p className="font-body text-body-md text-on-surface-variant">
                              {item.addressLabel}
                            </p>
                          </div>
                          <span
                            role="status"
                            className={`shrink-0 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT font-label text-label-sm whitespace-nowrap ${
                              isConfirmed
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-warning-container text-on-warning-container'
                            }`}
                          >
                            <span
                              className="material-symbols-outlined text-label-lg"
                              aria-hidden="true"
                            >
                              {isConfirmed ? 'verified' : 'schedule'}
                            </span>
                            <span>{item.statusLabel}</span>
                          </span>
                        </header>

                        <div className="flex items-center justify-between gap-gutter-sm bg-surface-container-low rounded-DEFAULT p-gutter-sm">
                          <div className="min-w-0">
                            <p className="font-label text-label-lg text-on-surface truncate">
                              {item.medName}
                            </p>
                            <p className="font-body text-label-sm text-on-surface-variant">
                              {item.stockCount} {item.stockCount === 1 ? 'tab' : 'tabs'}
                              {item.status === 'low' ? ' left' : ''} ·{' '}
                              {item.rxRequired ? 'Rx required' : 'OTC'}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-mono-md text-primary tabular-nums">
                              {formatPrice(item.basePrice)}
                            </p>
                            <p className="font-body text-label-sm text-on-surface-variant">
                              {isConfirmed ? 'per tab' : 'per tab (est.)'}
                            </p>
                          </div>
                        </div>

                        <footer className="flex items-center gap-gutter-sm">
                          {isConfirmed ? (
                            <button
                              type="button"
                              onClick={() => handleOpenModal(item)}
                              className="flex-1 inline-flex items-center justify-center min-h-[48px] px-gutter-lg rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary/90 transition-colors duration-state-change ease-state-change whitespace-nowrap"
                            >
                              {item.rxRequired ? 'Pre-Order with Reseta' : 'Pre-Order'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={item.pingSent}
                              onClick={() => handlePing(item)}
                              className="flex-1 inline-flex items-center justify-center min-h-[48px] px-gutter-lg rounded-md bg-surface-container-lowest border border-outline-variant text-primary font-label text-label-lg hover:bg-surface-container-low disabled:opacity-60 transition-colors duration-state-change ease-state-change whitespace-nowrap"
                            >
                              {item.pingSent
                                ? 'Ping Sent · Awaiting Reply'
                                : 'Ping Pharmacist (<5m)'}
                            </button>
                          )}
                        </footer>
                      </article>
                    );
                  })
                )}
              </section>
            </div>
          )}

          {/* TAB 2: OFFLINE PILL REMINDERS */}
          {activeTab === 'reminders' && (
            <div role="tabpanel" className="mt-gutter-lg flex flex-col gap-gutter-lg">
              <div className="bg-warning-container text-on-warning-container border border-outline-variant rounded-md p-gutter-md flex items-start gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-title-md shrink-0"
                  aria-hidden="true"
                >
                  health_and_safety
                </span>
                <p className="font-body text-body-md">
                  Reminders are saved to your account, but they do not sound or notify you yet.
                  Always{' '}
                  <strong className="font-semibold">verify with your pharmacist</strong> before
                  changing intervals.
                </p>
              </div>

              <form
                className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!reminderMedName.trim() || !reminderSchedule.trim()) return;
                  addReminder({ medName: reminderMedName, schedule: reminderSchedule });
                  setReminderMedName('');
                  setReminderSchedule('');
                  showToast('Reminder saved to your account. No alert is scheduled yet.');
                }}
              >
                <h3 className="font-headline text-title-md text-on-surface">Add a reminder</h3>
                <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
                  Medicine name
                  <input required value={reminderMedName} onChange={(event) => setReminderMedName(event.target.value)} placeholder="Enter the medicine on your prescription" className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface" />
                </label>
                <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
                  Schedule from your prescription or pharmacist
                  <input required value={reminderSchedule} onChange={(event) => setReminderSchedule(event.target.value)} placeholder="For example, daily at 8:00 PM" className="min-h-[48px] rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-body text-body-md text-on-surface" />
                </label>
                <button type="submit" className="min-h-[48px] rounded-md bg-primary font-label text-label-lg text-on-primary">Save reminder</button>
              </form>

              {reminders.map((rem) => {
                const isTaken = rem.status === 'taken';
                return (
                  <article
                    key={rem.id}
                    className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                  >
                    <header className="flex items-start justify-between gap-gutter-sm">
                      <div>
                        <h3 className="font-headline text-title-md text-on-surface">
                          {rem.medName}
                        </h3>
                        <p className="font-body text-body-md text-on-surface-variant">
                          {rem.schedule}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-DEFAULT tabular-nums whitespace-nowrap shrink-0 ${
                          isTaken
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-surface-container text-on-surface'
                        }`}
                      >
                        {rem.statusBadge}
                      </span>
                    </header>

                    <p className="font-body text-label-sm text-secondary">{rem.verifiedBy}</p>

                    {!isTaken && (
                      <footer className="grid grid-cols-2 gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => {
                            void markReminderTaken(rem.id);
                            showToast('Dose recorded. No alarm is scheduled.');
                          }}
                          className="min-h-[48px] px-gutter-md rounded-md bg-secondary text-on-secondary font-label text-label-lg hover:opacity-95 transition-opacity whitespace-nowrap"
                        >
                          Mark Taken
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void snoozeReminder(rem.id);
                            showToast('Reminder snoozed for 15 minutes.');
                          }}
                          className="min-h-[48px] px-gutter-md rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors whitespace-nowrap"
                        >
                          {rem.status === 'snoozed' ? 'Snoozed 15m' : 'Snooze 15m'}
                        </button>
                      </footer>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* TAB 3: ROLE-SEPARATED CHATS */}
          {activeTab === 'chats' && (
            <div role="tabpanel" className="mt-gutter-lg flex flex-col gap-gutter-lg">
              <div
                role="tablist"
                aria-label="Chat channels"
                className="grid grid-cols-2 gap-gutter-xs p-gutter-xs bg-surface-container rounded-md border border-outline-variant"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={chatChannel === 'pharma'}
                  onClick={() => {
                    setChatChannel('pharma');
                    setInitialChatKey(null);
                  }}
                  className={`min-h-[44px] min-w-0 px-gutter-sm rounded-DEFAULT flex flex-col items-center justify-center font-label text-label-sm transition-colors ${
                    chatChannel === 'pharma'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="truncate max-w-full">Pharmacist</span>
                  <span className="font-mono text-[11px] opacity-85 truncate max-w-full tabular-nums">
                    {pharmacistThreadItems.length} {pharmacistThreadItems.length === 1 ? 'thread' : 'threads'}
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chatChannel === 'driver'}
                  onClick={() => {
                    setChatChannel('driver');
                    setInitialChatKey(null);
                  }}
                  className={`min-h-[44px] min-w-0 px-gutter-sm rounded-DEFAULT flex flex-col items-center justify-center font-label text-label-sm transition-colors ${
                    chatChannel === 'driver'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="truncate max-w-full">Driver</span>
                  <span className="font-mono text-[11px] opacity-85 truncate max-w-full tabular-nums">
                    {driverThreadItems.length} {driverThreadItems.length === 1 ? 'thread' : 'threads'}
                  </span>
                </button>
              </div>

              {chatChannel === 'pharma' ? (
                <ChatThreadList
                  key="customer-pharma-threads"
                  items={pharmacistThreadItems}
                  threads={threads}
                  placeholder="Message the pharmacist..."
                  emptyText="No pharmacist chats yet. Ping a botica or place a pre-order to start one."
                  canClose={false}
                  initialExpandedKey={initialChatKey}
                  onExpand={(target) => void loadThread(target)}
                  onSend={(target, text) => void sendThreadMessage(target, text)}
                />
              ) : (
                <ChatThreadList
                  key="customer-driver-threads"
                  items={driverThreadItems}
                  threads={threads}
                  placeholder="Message your rider..."
                  emptyText="Rider chats appear once a delivery is assigned."
                  canClose={false}
                  initialExpandedKey={initialChatKey}
                  onExpand={(target) => void loadThread(target)}
                  onSend={(target, text) => void sendThreadMessage(target, text)}
                />
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <ProfilePanel
              profile={customerProfile}
              orders={resetaOrders}
              initialSection={profileSection}
              onSectionChange={setProfileSection}
              onSave={updateCustomerProfile}
              onLogout={onLogout}
            />
          )}
        </div>
      </div>

      <BottomNavigation
        ariaLabel="Customer navigation"
        activeId={activeTab}
        items={[
          { id: 'home', label: 'Home', icon: 'home' },
          { id: 'medicines', label: 'Medicines', icon: 'medication' },
          { id: 'reminders', label: 'Reminders', icon: 'notifications' },
          { id: 'chats', label: 'Chats', icon: 'chat' },
          { id: 'profile', label: 'Profile', icon: 'person' },
        ]}
        onSelect={(tab) => {
          setInitialChatKey(null);
          if (tab === 'profile') setProfileSection('details');
          setActiveTab(tab);
        }}
      />

      {/* Inline Pre-Order & Reseta Sheet Modal */}
      {modalItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-med-title"
          onClick={() => setModalItem(null)}
          className="fixed inset-0 z-40 bg-on-surface/50 flex items-end sm:items-center justify-center p-gutter-md"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="max-h-[92vh] w-full max-w-md overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          >
            <div className="flex items-start justify-between gap-gutter-sm">
              <div>
                <h3 id="modal-med-title" className="font-headline text-headline-md text-on-surface">
                  {modalItem.medName}
                </h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  {modalItem.boticaName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalItem(null)}
                aria-label="Close pre-order sheet"
                className="w-11 h-11 rounded-md border border-outline-variant flex items-center justify-center shrink-0 hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-title-md">close</span>
              </button>
            </div>

            <label className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm cursor-pointer hover:bg-surface-container transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                <div className="flex items-center gap-gutter-xs min-w-0">
                  <span
                    className="material-symbols-outlined text-title-md text-primary shrink-0"
                    aria-hidden="true"
                  >
                    receipt_long
                  </span>
                  <span className="font-label text-label-sm text-on-surface">
                    Prescription photo (reseta)
                  </span>
                </div>
                <span
                  className={`inline-flex items-center px-gutter-xs py-gutter-xs rounded-sm font-label text-label-sm whitespace-nowrap shrink-0 ${
                    modalItem.rxRequired
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  {modalItem.rxRequired ? 'Required for Rx' : 'Optional for OTC'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm min-w-0">
                <div className="min-w-0 flex-1">
                  <p className="font-label text-label-lg text-on-surface truncate">
                    {resetaFilename}
                  </p>
                  <p className="font-body text-label-sm text-on-surface-variant">
                    The photo is uploaded to the pharmacy's private storage for verification.
                    Pharmacy staff must verify the original prescription and discount eligibility.
                  </p>
                </div>
                <span className="font-label text-label-sm text-secondary shrink-0">Private upload</span>
              </div>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setResetaFilename(`Uploading ${file.name}…`);
                  uploadImage(file, 'reseta')
                    .then((path) => {
                      setResetaUploadPath(path);
                      setResetaFilename(`Reseta: ${file.name}`);
                    })
                    .catch(() => {
                      setResetaUploadPath(null);
                      setResetaFilename('Upload failed — pick the photo again');
                      showToast("The photo couldn't be uploaded. Try again.");
                    });
                }}
              />
            </label>

            <div className="grid gap-gutter-sm sm:grid-cols-2">
              <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
                Patient or recipient
                <input required value={checkoutDetails.patientName} onChange={(event) => setCheckoutDetails((current) => ({ ...current, patientName: event.target.value }))} className="min-h-[46px] min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface" />
              </label>
              <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
                Caregiver
                <input value={checkoutDetails.caregiverName} onChange={(event) => setCheckoutDetails((current) => ({ ...current, caregiverName: event.target.value }))} className="min-h-[46px] min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface" />
              </label>
              <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
                Contact number
                <input required type="tel" value={checkoutDetails.phone} onChange={(event) => setCheckoutDetails((current) => ({ ...current, phone: event.target.value }))} className="min-h-[46px] min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface" />
              </label>
              <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant">
                Payment
                <select value={checkoutDetails.paymentNote} onChange={(event) => setCheckoutDetails((current) => ({ ...current, paymentNote: event.target.value }))} className="min-h-[46px] min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface">
                  <option>Cash on delivery</option>
                  <option>Pay at pharmacy</option>
                </select>
              </label>
              <label className="flex flex-col gap-gutter-xs font-label text-label-sm text-on-surface-variant sm:col-span-2">
                Delivery address
                <input required value={checkoutDetails.dropoffAddress} onChange={(event) => setCheckoutDetails((current) => ({ ...current, dropoffAddress: event.target.value }))} className="min-h-[46px] min-w-0 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-body text-body-md text-on-surface" />
              </label>
            </div>
            <p className="font-body text-label-sm text-on-surface-variant">No payment is processed online — the pharmacy collects on delivery and verifies your reseta first.</p>

            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-on-surface-variant">Quantity</span>
              <div className="flex items-center gap-gutter-xs">
                {[10, 15, 30].map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setPreorderQty(qty)}
                    className={`min-h-[36px] px-gutter-sm rounded-DEFAULT font-mono text-mono-sm tabular-nums border ${
                      preorderQty === qty
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface-container-low text-on-surface border-outline-variant'
                    }`}
                  >
                    {qty} tabs
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-b border-outline-variant py-gutter-sm">
              <span className="font-body text-body-md text-on-surface-variant">
                Estimated Total ({preorderQty} tabs{seniorDiscount ? ', -20% estimate' : ''})
              </span>
              <span className="font-mono text-mono-md text-primary tabular-nums">
                ₱
                {(
                  (seniorDiscount ? modalItem.basePrice * 0.8 : modalItem.basePrice) * preorderQty
                ).toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleConfirmPreorder}
              className="min-h-[48px] w-full rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary/90 transition-colors duration-state-change ease-state-change"
            >
              Confirm Pre-Order
            </button>
          </div>
        </div>
      )}

      {/* Local Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          className="absolute bottom-4 left-4 right-4 z-30 bg-inverse-surface text-inverse-on-surface px-gutter-lg py-gutter-md rounded-md font-label text-label-sm text-center shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </section>
  );
};

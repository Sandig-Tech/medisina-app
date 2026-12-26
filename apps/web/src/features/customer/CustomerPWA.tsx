import React, { useEffect, useMemo, useState } from 'react';
import {
  threadKey,
  useMedisina,
  type CheckoutDetails,
  type StockItem,
  type ThreadTarget,
} from '../../store/medisinaStore';
import { displayOrderNumber } from '../../store/mappers';
import { HomePanel } from './HomePanel';
import { ProfilePanel } from './ProfilePanel';
import { BottomNavigation } from '../shared/BottomNavigation';
import { uploadImage } from '../../lib/api';
import { deliveryConfirmationState } from '../../store/deliveryConfirmation';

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
    pingBotica,
    createPreorder,
    markReminderTaken,
    snoozeReminder,
    loadThread,
    sendThreadMessage,
    updateCustomerProfile,
    addReminder,
    confirmDeliveryByCustomer,
  } = useMedisina();

  const [activeTab, setActiveTab] = useState<CustomerTab>('home');
  const [profileSection, setProfileSection] = useState<ProfileSection>('details');
  const [chatChannel, setChatChannel] = useState<ChatChannel>('pharma');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [checkoutFailed, setCheckoutFailed] = useState(false);
  /** Open ping conversation selected in the pharmacist chat pane (null = order chat). */
  const [pingTargetId, setPingTargetId] = useState<string | null>(null);
  const [modalItem, setModalItem] = useState<StockItem | null>(null);
  const [preorderQty, setPreorderQty] = useState<number>(30);
  const [resetaFilename, setResetaFilename] = useState<string>('No prescription photo selected');
  /** Storage path returned by POST /uploads once the reseta photo is captured. */
  const [resetaUploadPath, setResetaUploadPath] = useState<string | null>(null);
  const [pharmaInput, setPharmaInput] = useState('');
  const [driverInput, setDriverInput] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [confirmSubmitting, setConfirmSubmitting] = useState(false);
  const [confirmationNow, setConfirmationNow] = useState(() => Date.now());
  const [reminderMedName, setReminderMedName] = useState('');
  const [reminderSchedule, setReminderSchedule] = useState('');
  const [checkoutDetails, setCheckoutDetails] = useState<CheckoutDetails>({
    patientName: customerProfile.name,
    caregiverName: customerProfile.caregiverName,
    phone: customerProfile.phone,
    dropoffAddress: customerProfile.address,
    paymentNote: 'Cash on delivery',
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const activeOrder = useMemo(
    () => resetaOrders.find((order) => order.id === selectedOrderId) ?? resetaOrders[0],
    [resetaOrders, selectedOrderId]
  );

  useEffect(() => {
    if (activeOrder?.deliveryStep !== 3 || activeOrder.confirmedAt || activeOrder.confirmationRequestedAt === undefined) return;
    const intervalId = window.setInterval(() => setConfirmationNow(Date.now()), 10_000);
    return () => window.clearInterval(intervalId);
  }, [activeOrder?.id, activeOrder?.deliveryStep, activeOrder?.confirmationRequestedAt, activeOrder?.confirmedAt]);
  const driverChatOrders = useMemo(
    () => resetaOrders.filter((order) => order.driverAssigned),
    [resetaOrders]
  );

  // Two chat threads per order, plus one ad-hoc thread per stock ping — the
  // customer can talk to a botica before any order exists.
  const effectivePingId = useMemo(
    () => pingTargetId ?? (activeOrder ? null : (pings[0]?.id ?? null)),
    [pingTargetId, activeOrder, pings]
  );
  const pharmaTarget = useMemo<ThreadTarget | null>(() => {
    if (effectivePingId) return { kind: 'ping', pingId: effectivePingId };
    return activeOrder
      ? { kind: 'order', orderId: activeOrder.id, channel: 'pharmacist_to_customer' }
      : null;
  }, [effectivePingId, activeOrder]);
  const driverTarget = useMemo<ThreadTarget | null>(
    () =>
      activeOrder ? { kind: 'order', orderId: activeOrder.id, channel: 'driver_to_customer' } : null,
    [activeOrder]
  );

  const pharmaMessages = pharmaTarget ? (threads[threadKey(pharmaTarget)] ?? []) : [];
  const driverMessages = driverTarget ? (threads[threadKey(driverTarget)] ?? []) : [];

  // Fetch a thread's messages the first time it is shown (and on refresh the
  // thread may be stale, so this runs whenever the target changes).
  useEffect(() => {
    if (activeTab !== 'chats') return;
    if (chatChannel === 'pharma' && pharmaTarget) void loadThread(pharmaTarget);
    if (chatChannel === 'driver' && driverTarget) void loadThread(driverTarget);
  }, [activeTab, chatChannel, pharmaTarget, driverTarget, loadThread]);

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
        if (activeOrder.confirmationRequestedAt && !activeOrder.confirmedAt) {
          return deliveryConfirmationState(activeOrder.confirmationRequestedAt, activeOrder.confirmedAt, confirmationNow) === 'pending'
            ? 'Rider is waiting for your confirmation'
            : 'Rider confirmation request expired';
        }
        return 'Rider in transit';
      case 4:
        if (activeOrder.confirmationMethod === 'app' && activeOrder.confirmedAt) {
          return `Delivered · confirmed in app · ${new Date(activeOrder.confirmedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
        }
        if (activeOrder.confirmedAt) {
          return `Delivered · PIN verified · ${new Date(activeOrder.confirmedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
        }
        return 'Delivered · Completed';
    }
  }, [activeOrder, confirmationNow]);

  const handleConfirmDeliveryInApp = async () => {
    if (!activeOrder || confirmSubmitting) return;
    setConfirmSubmitting(true);
    const confirmed = await confirmDeliveryByCustomer(activeOrder.id);
    setConfirmSubmitting(false);
    if (confirmed) {
      setConfirmDialogOpen(false);
      showToast('Delivery confirmed in app.');
    }
  };

  const activeOrderIndex = activeOrder
    ? resetaOrders.findIndex((order) => order.id === activeOrder.id) + 1
    : 0;
  const preorderQuantities = modalItem
    ? [10, 15, 30].filter((quantity) => quantity <= modalItem.stockCount)
    : [];
  const quantityChoices =
    preorderQuantities.length > 0
      ? preorderQuantities
      : modalItem && modalItem.stockCount > 0
        ? [modalItem.stockCount]
        : [];

  const driverChatStatus = activeOrder
    ? activeOrder.deliveryStep === 4
      ? 'Delivered'
      : activeOrder.deliveryStep === 3
        ? 'In Transit'
        : activeOrder.deliveryStep === 2
          ? 'Picked Up'
          : activeOrder.driverAssigned
            ? 'Rider Assigned'
            : 'Waiting for Rider'
    : 'No Delivery';

  useEffect(() => {
    if (activeOrder && !activeOrder.driverAssigned && chatChannel === 'driver') {
      setChatChannel('pharma');
    }
  }, [activeOrder, chatChannel]);

  const formatPrice = (base: number) => {
    const finalPrice = seniorDiscount ? base * 0.8 : base;
    return `₱${finalPrice.toFixed(2)}`;
  };

  const handleOpenModal = (item: StockItem) => {
    setModalItem(item);
    const quantities = [10, 15, 30].filter((quantity) => quantity <= item.stockCount);
    setPreorderQty(quantities[quantities.length - 1] ?? item.stockCount);
    setCheckoutFailed(false);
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
    if (!modalItem || orderSubmitting) return;
    if (!checkoutDetails.patientName.trim() || !checkoutDetails.phone.trim() || !checkoutDetails.dropoffAddress.trim()) {
      showToast('Enter the recipient, phone number, and delivery address.');
      return;
    }
    if (!quantityChoices.includes(preorderQty)) {
      showToast('Choose a quantity that is currently in stock.');
      return;
    }

    setOrderSubmitting(true);
    try {
      const created = await createPreorder(modalItem, preorderQty, {
        ...checkoutDetails,
        rxImageUrl: resetaUploadPath ?? undefined,
      });
      if (!created) {
        setCheckoutFailed(true);
        return;
      }
      setCheckoutFailed(false);
      setModalItem(null);
      setSelectedOrderId(created.id);
      setResetaUploadPath(null);
      setActiveTab('profile');
      setProfileSection('orders');
      showToast(`Order ${created.orderNumber} sent to the pharmacy.`);
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handlePing = async (item: StockItem) => {
    const pingId = await pingBotica(item.id);
    if (!pingId) return; // API rejected it — state.error carries the reason
    // Land the customer straight into the new conversation with the botica.
    setPingTargetId(pingId);
    setChatChannel('pharma');
    setActiveTab('chats');
    showToast(`Ping sent to ${item.boticaName.split('—')[0].trim()}. Replies arrive here.`);
  };

  const handleSendPharma = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pharmaTarget) {
      showToast('Ping a botica or place a pre-order to start a conversation.');
      return;
    }
    if (!pharmaInput.trim()) return;
    void sendThreadMessage(pharmaTarget, pharmaInput);
    setPharmaInput('');
  };

  const handleSendDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverTarget) {
      showToast('The rider chat opens once a delivery is active.');
      return;
    }
    if (!driverInput.trim()) return;
    void sendThreadMessage(driverTarget, driverInput);
    setDriverInput('');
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
            className="flex flex-col gap-gutter-sm rounded-md bg-primary-container p-gutter-md text-on-primary-container"
          >
            <div className="flex min-w-0 items-center gap-gutter-sm">
              {resetaOrders.length > 1 ? (
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Select an order</span>
                  <select
                    value={activeOrder.id}
                    onChange={(event) => {
                      setSelectedOrderId(event.target.value);
                      setPingTargetId(null);
                    }}
                    aria-label={`Select order ${activeOrderIndex} of ${resetaOrders.length}`}
                    title={activeOrder.orderNumber}
                    className="min-h-[40px] w-full min-w-0 appearance-none truncate rounded-md border border-primary/20 bg-surface-container-lowest px-gutter-sm pr-9 font-label text-label-sm text-on-surface"
                  >
                    {resetaOrders.map((order) => (
                      <option key={order.id} value={order.id}>
                        {displayOrderNumber(order.orderNumber)} · {order.patientName || 'Patient'}
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined pointer-events-none absolute right-gutter-sm top-1/2 -translate-y-1/2 text-body-md text-on-surface-variant" aria-hidden="true">
                    expand_more
                  </span>
                </label>
              ) : (
                <span title={activeOrder.orderNumber} className="min-h-[40px] min-w-0 flex-1 truncate rounded-md border border-primary/20 bg-surface-container-lowest px-gutter-sm py-gutter-sm font-label text-label-sm text-on-surface">
                  {displayOrderNumber(activeOrder.orderNumber)} · {activeOrder.patientName || 'Patient'}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveTab('chats');
                  setPingTargetId(null);
                  setChatChannel(activeOrder.driverAssigned ? 'driver' : 'pharma');
                }}
                aria-label={`Open chat for order ${activeOrder.orderNumber}`}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary transition-colors duration-state-change ease-state-change hover:bg-primary/90"
              >
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  chat
                </span>
              </button>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-x-gutter-sm gap-y-gutter-xs">
              <span className="rounded-DEFAULT bg-primary px-gutter-sm py-gutter-xs font-label text-label-sm text-on-primary">
                {activeOrderStatusText}
              </span>
              <p className="min-w-0 truncate font-body text-body-md text-on-primary-container">
                {activeOrder.shortMed}
              </p>
            </div>
            {activeOrder.driverAssigned && activeOrder.deliveryStep < 4 && activeOrder.pickupPin && (
              <p className="flex flex-wrap items-center gap-gutter-xs font-body text-body-md text-on-primary-container">
                <span>Keep this ready — give it to your rider at the door:</span>
                <strong className="rounded-sm bg-primary/10 px-gutter-sm py-gutter-xs font-mono text-mono-md font-semibold tracking-wide text-primary tabular-nums">
                  {activeOrder.pickupPin}
                </strong>
              </p>
            )}
            {activeOrder.deliveryStep === 3 && deliveryConfirmationState(activeOrder.confirmationRequestedAt, activeOrder.confirmedAt, confirmationNow) === 'pending' && (
              <div className="rounded-md border border-primary/20 bg-surface-container-lowest p-gutter-md text-on-surface">
                <p className="font-label text-label-md">Your rider is waiting for delivery confirmation.</p>
                <p className="mt-gutter-xs font-body text-label-sm text-on-surface-variant">Confirm only after the order has been handed to you. You can also give the rider the PIN above.</p>
                <button type="button" onClick={() => setConfirmDialogOpen(true)} className="mt-gutter-sm min-h-[48px] w-full rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary">Confirm delivery</button>
              </div>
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
                            <p className="money-amount text-mono-md text-primary">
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
                              disabled={item.stockCount === 0}
                              onClick={() => handleOpenModal(item)}
                              className="flex-1 inline-flex items-center justify-center min-h-[48px] px-gutter-lg rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {item.stockCount === 0 ? 'Out of stock' : 'Pre-Order with Reseta'}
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
              <div className="grid grid-cols-2 gap-gutter-xs p-gutter-xs bg-surface-container rounded-md border border-outline-variant">
                <button
                  type="button"
                  onClick={() => setChatChannel('pharma')}
                  aria-label={activeOrder
                    ? `Pharmacist chat for order ${activeOrder.orderNumber}, ${activeOrder.patientName}`
                    : 'Pharmacist chat'}
                  className={`flex min-h-[56px] min-w-0 flex-col items-start justify-center gap-gutter-xs rounded-DEFAULT px-gutter-sm py-gutter-xs text-left font-label text-label-sm transition-colors ${
                    chatChannel === 'pharma'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="w-full truncate">
                    {activeOrder ? `Pharmacist · ${displayOrderNumber(activeOrder.orderNumber)}` : 'Pharmacist Chat'}
                  </span>
                  {activeOrder && <span className="w-full truncate font-body text-label-sm">{activeOrder.patientName}</span>}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const order =
                      driverChatOrders.find((candidate) => candidate.id === activeOrder?.id) ??
                      driverChatOrders[0];
                    if (order) {
                      setSelectedOrderId(order.id);
                      setDriverInput('');
                    }
                    setChatChannel('driver');
                  }}
                  aria-label={activeOrder
                    ? `Driver chat for order ${activeOrder.orderNumber}, ${activeOrder.patientName}`
                    : 'Driver chat'}
                  className={`flex min-h-[56px] min-w-0 flex-col items-start justify-center gap-gutter-xs rounded-DEFAULT px-gutter-sm py-gutter-xs text-left font-label text-label-sm transition-colors ${
                    chatChannel === 'driver'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="w-full truncate">
                    {activeOrder ? `Driver · ${displayOrderNumber(activeOrder.orderNumber)}` : 'Driver Chat'}
                  </span>
                  {activeOrder && <span className="w-full truncate font-body text-label-sm">{activeOrder.patientName}</span>}
                </button>
              </div>

              {chatChannel === 'pharma' ? (
                <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
                  {/* One conversation per ping, plus the order's pharmacy thread. */}
                  {pings.length > 0 && (
                    <div className="flex gap-gutter-xs overflow-x-auto pb-gutter-xs" aria-label="Pharmacy conversations">
                      {activeOrder && (
                        <button
                          type="button"
                          onClick={() => setPingTargetId(null)}
                          className={`min-h-[34px] px-gutter-sm rounded-DEFAULT font-label text-label-sm whitespace-nowrap shrink-0 border ${
                            effectivePingId === null
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface-container-low text-on-surface-variant border-outline-variant'
                          }`}
                        >
                          Order chat
                        </button>
                      )}
                      {pings.map((ping) => (
                        <button
                          key={ping.id}
                          type="button"
                          onClick={() => setPingTargetId(ping.id)}
                          className={`min-h-[34px] px-gutter-sm rounded-DEFAULT font-label text-label-sm whitespace-nowrap shrink-0 border ${
                            effectivePingId === ping.id
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface-container-low text-on-surface-variant border-outline-variant'
                          }`}
                        >
                          {ping.medLabel}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
                    <div className="min-w-0">
                      <h3 className="font-headline text-title-md text-on-surface truncate">
                        {pharmaTarget?.kind === 'ping' ? 'Stock Ping Chat' : 'Pharmacy Chat'}
                      </h3>
                      <p className="font-body text-label-sm text-on-surface-variant truncate">
                        {pharmaTarget?.kind === 'ping'
                          ? 'Live stock request · replies within 5 minutes'
                          : activeOrder
                            ? `Order ${displayOrderNumber(activeOrder.orderNumber)} · ${activeOrder.patientName} · ${activeOrder.boticaName}`
                            : 'Reseta pre-screening'}
                      </p>
                    </div>
                    <span className="font-label text-label-sm text-secondary bg-success-container text-on-success-container px-gutter-sm py-gutter-xs rounded-DEFAULT whitespace-nowrap">
                      Online
                    </span>
                  </div>

                  <div className="flex flex-col gap-gutter-sm max-h-[260px] overflow-y-auto pr-gutter-xs">
                    {pharmaMessages.length === 0 && (
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {pharmaTarget
                          ? 'No messages yet. Say hello — the botica replies here.'
                          : 'No conversation yet. Ping a botica or place a pre-order to start one.'}
                      </p>
                    )}
                    {pharmaMessages.map((msg) => {
                      const isSelf = msg.isSelf;
                      return (
                        <div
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
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleSendPharma}
                    className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-outline-variant"
                  >
                    <input
                      type="text"
                      value={pharmaInput}
                      onChange={(e) => setPharmaInput(e.target.value)}
                      placeholder="Message the pharmacist..."
                      className="flex-1 min-h-[44px] px-gutter-md rounded-md bg-surface-container-low border border-outline-variant text-body-md text-on-surface"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-gutter-md rounded-md bg-primary text-on-primary font-label text-label-sm whitespace-nowrap shrink-0"
                    >
                      Send
                    </button>
                  </form>
                </div>
              ) : (
                <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
                  {driverChatOrders.length > 1 && (
                    <div
                      role="group"
                      aria-label="Chats by delivery"
                      className="flex gap-gutter-xs overflow-x-auto border-b border-outline-variant pb-gutter-sm"
                    >
                      {driverChatOrders.map((order) => (
                        <button
                          key={order.id}
                          type="button"
                          onClick={() => {
                            setSelectedOrderId(order.id);
                            setDriverInput('');
                          }}
                          aria-pressed={order.id === activeOrder?.id}
                          aria-label={`Driver chat for order ${order.orderNumber}, ${order.patientName || 'patient'}`}
                          className={`min-h-[44px] shrink-0 rounded-md border px-gutter-md text-left transition-colors ${
                            order.id === activeOrder?.id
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
                  <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm gap-gutter-sm">
                    <div className="min-w-0">
                      <h3 className="font-headline text-title-md text-on-surface truncate">
                        Rider Chat
                      </h3>
                      <p className="font-body text-label-sm text-on-surface-variant truncate">
                        {activeOrder
                          ? `Active Delivery · Order ${displayOrderNumber(activeOrder.orderNumber)}`
                          : 'No active delivery'}
                      </p>
                    </div>
                    <span className="font-mono text-mono-sm bg-success-container text-on-success-container px-gutter-sm py-gutter-xs rounded-DEFAULT whitespace-nowrap shrink-0">
                      {driverChatStatus}
                    </span>
                  </div>

                  <div className="flex flex-col gap-gutter-sm max-h-[260px] overflow-y-auto pr-gutter-xs">
                    {driverMessages.length === 0 && (
                      <p className="font-body text-label-sm text-on-surface-variant">
                        {driverTarget
                          ? 'No messages yet.'
                          : 'The rider chat opens once a delivery is active.'}
                      </p>
                    )}
                    {driverMessages.map((msg) => {
                      const isSelf = msg.isSelf;
                      return (
                        <div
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
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleSendDriver}
                    className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-outline-variant"
                  >
                    <input
                      type="text"
                      value={driverInput}
                      onChange={(e) => setDriverInput(e.target.value)}
                      placeholder="Message rider..."
                      className="flex-1 min-h-[44px] px-gutter-md rounded-md bg-surface-container-low border border-outline-variant text-body-md text-on-surface"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-gutter-md rounded-md bg-primary text-on-primary font-label text-label-sm whitespace-nowrap shrink-0"
                    >
                      Send
                    </button>
                  </form>
                </div>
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
          className="fixed inset-0 z-40 bg-on-surface/50 flex items-end sm:items-center justify-center p-gutter-md"
        >
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md shadow-xl">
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
                disabled={orderSubmitting}
                onClick={() => setModalItem(null)}
                aria-label="Close pre-order sheet"
                className="w-11 h-11 rounded-md border border-outline-variant flex items-center justify-center shrink-0 hover:bg-surface-container-low disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-title-md">close</span>
              </button>
            </div>

            <label className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-sm cursor-pointer hover:bg-surface-container transition-colors">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <span
                  className="material-symbols-outlined text-headline-md text-primary shrink-0"
                  aria-hidden="true"
                >
                  receipt_long
                </span>
                <div className="min-w-0">
                  <p className="font-label text-label-lg text-on-surface truncate">
                    {resetaFilename}
                  </p>
                  <p className="font-body text-label-sm text-on-surface-variant">
                    The photo is uploaded to the pharmacy's private storage for verification.
                    Pharmacy staff must verify the original prescription and discount eligibility.
                  </p>
                </div>
              </div>
              <span className="font-label text-label-sm text-secondary shrink-0">Private upload</span>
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

            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-on-surface-variant">Quantity</span>
                <span className="font-body text-label-sm text-on-surface-variant">
                  {modalItem.stockCount} available
                </span>
              </div>
              <div className="flex items-center gap-gutter-xs">
                {quantityChoices.map((qty) => (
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
            {modalItem.stockCount === 0 && (
              <p role="alert" className="rounded-md bg-error-container p-gutter-sm font-body text-label-sm text-on-error-container">
                No stock is currently available for this item.
              </p>
            )}
            {checkoutFailed && (
              <p role="alert" className="rounded-md bg-error-container p-gutter-sm font-body text-label-sm text-on-error-container">
                {error ?? 'The order could not be placed. Check stock availability and try again.'}
              </p>
            )}

            <div className="flex items-center justify-between border-t border-b border-outline-variant py-gutter-sm">
              <span className="font-body text-body-md text-on-surface-variant">
                Estimated Total ({preorderQty} tabs{seniorDiscount ? ', -20% estimate' : ''})
              </span>
              <span className="money-amount text-mono-md text-primary">
                ₱
                {(
                  (seniorDiscount ? modalItem.basePrice * 0.8 : modalItem.basePrice) * preorderQty
                ).toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              disabled={orderSubmitting || quantityChoices.length === 0}
              onClick={() => void handleConfirmPreorder()}
              className="min-h-[48px] w-full rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change disabled:cursor-not-allowed disabled:opacity-60"
            >
              {orderSubmitting ? 'Submitting order…' : 'Confirm Pre-Order'}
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
      {confirmDialogOpen && activeOrder && (
        <div role="dialog" aria-modal="true" aria-labelledby="confirm-delivery-title" className="fixed inset-0 z-50 grid place-items-center bg-on-surface/60 p-page-margin">
          <section className="w-full max-w-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-xl">
            <h2 id="confirm-delivery-title" className="font-headline text-headline-md text-on-surface">Confirm you received the order?</h2>
            <p className="mt-gutter-sm font-body text-body-md text-on-surface-variant">This completes {displayOrderNumber(activeOrder.orderNumber)}. Confirm only if the rider has handed the medicine to you.</p>
            {error && <p role="alert" className="mt-gutter-md rounded-md bg-error-container p-gutter-sm font-body text-label-sm text-on-error-container">{error}</p>}
            <div className="mt-gutter-lg flex gap-gutter-sm">
              <button type="button" disabled={confirmSubmitting} onClick={() => setConfirmDialogOpen(false)} className="min-h-[48px] flex-1 rounded-md border border-outline-variant font-label text-label-md text-on-surface disabled:opacity-60">Not yet</button>
              <button type="button" disabled={confirmSubmitting} onClick={() => void handleConfirmDeliveryInApp()} className="min-h-[48px] flex-1 rounded-md bg-primary px-gutter-sm font-label text-label-md text-on-primary disabled:opacity-60">{confirmSubmitting ? 'Confirming…' : 'Yes, I received it'}</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
};

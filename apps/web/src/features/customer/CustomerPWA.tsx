import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  History,
  Home,
  Info,
  MessageSquare,
  Pill,
  UserRound,
  X,
} from 'lucide-react';
import {
  threadKey,
  useMedisina,
  type CheckoutDetails,
  type StockItem,
  type ThreadTarget,
} from '../../store/medisinaStore';
import { useThreadRealtime } from '../../hooks/useThreadRealtime';
import { HomePanel } from './HomePanel';
import { ProfilePanel } from './ProfilePanel';
import { CustomerMedicinesPanel, type MedicinesSubView } from './CustomerMedicinesPanel';
import { CustomerChatsPanel } from './CustomerChatsPanel';
import { PreorderModal } from './PreorderModal';
import { BottomNavigation } from '../shared/BottomNavigation';
import { ActivityHistory } from '../shared/ActivityHistory';
import { CardSkeletonList } from '../shared/Skeleton';
import { Toast } from '../shared/Toast';
import { resolveDriverChatOrder } from './customerChat';
import { checkoutBlockReason, CHECKOUT_BLOCK_MESSAGE } from './customerCheckout';

type CustomerTab = 'home' | 'medicines' | 'orders' | 'chats' | 'profile';
type ChatChannel = 'pharma' | 'driver';
type ProfileSection = 'details' | 'orders' | 'reminders';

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
    refreshOrders,
  } = useMedisina();

  const [activeTab, setActiveTab] = useState<CustomerTab>('home');
  const [medicinesView, setMedicinesView] = useState<MedicinesSubView>('instock');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [profileSection, setProfileSection] = useState<ProfileSection>('details');
  const [chatChannel, setChatChannel] = useState<ChatChannel>('pharma');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [checkoutFailed, setCheckoutFailed] = useState(false);
  const [pingTargetId, setPingTargetId] = useState<string | null>(null);
  const [modalItem, setModalItem] = useState<StockItem | null>(null);
  const [preorderQty, setPreorderQty] = useState<number>(30);
  const [resetaFilename, setResetaFilename] = useState<string>('Attach prescription photo');
  const [resetaUploadPath, setResetaUploadPath] = useState<string | null>(null);
  const [pharmaInput, setPharmaInput] = useState('');
  const [driverInput, setDriverInput] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [checkoutDetails, setCheckoutDetails] = useState<CheckoutDetails>({
    patientName: customerProfile.name,
    caregiverName: customerProfile.caregiverName,
    phone: customerProfile.phone,
    dropoffAddress: customerProfile.address,
    paymentNote: 'Cash on delivery',
  });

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
    () => resetaOrders.find((order) => order.id === selectedOrderId) ?? resetaOrders[0],
    [resetaOrders, selectedOrderId]
  );
  const hasActiveDelivery = Boolean(
    activeOrder && activeOrder.rxStatus !== 'rejected' && activeOrder.deliveryStep < 4
  );

  useEffect(() => {
    if (activeTab !== 'chats' && !hasActiveDelivery) return;
    if (activeTab === 'chats') void refreshOrders();
    const intervalId = window.setInterval(() => {
      void refreshOrders();
    }, 10_000);
    return () => window.clearInterval(intervalId);
  }, [activeTab, hasActiveDelivery, refreshOrders]);

  const driverChatOrders = useMemo(
    () => resetaOrders.filter((order) => order.driverAssigned),
    [resetaOrders]
  );
  const driverChatOrder = useMemo(
    () => resolveDriverChatOrder(resetaOrders, selectedOrderId),
    [resetaOrders, selectedOrderId]
  );

  useEffect(() => {
    if (chatChannel === 'driver' && driverChatOrder && selectedOrderId !== driverChatOrder.id) {
      setSelectedOrderId(driverChatOrder.id);
    }
  }, [chatChannel, driverChatOrder, selectedOrderId]);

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
      driverChatOrder
        ? { kind: 'order', orderId: driverChatOrder.id, channel: 'driver_to_customer' }
        : null,
    [driverChatOrder]
  );

  const pharmaMessages = pharmaTarget ? (threads[threadKey(pharmaTarget)] ?? []) : [];
  const driverMessages = driverTarget ? (threads[threadKey(driverTarget)] ?? []) : [];

  useThreadRealtime(
    activeTab === 'chats' ? (chatChannel === 'pharma' ? pharmaTarget : driverTarget) : null
  );

  useEffect(() => {
    if (activeTab !== 'chats') return;
    const target = chatChannel === 'pharma' ? pharmaTarget : driverTarget;
    if (!target) return;
    void loadThread(target);
  }, [activeTab, chatChannel, pharmaTarget, driverTarget, loadThread]);

  const preorderQuantities = modalItem
    ? [10, 15, 30].filter((quantity) => quantity <= modalItem.stockCount)
    : [];
  const quantityChoices =
    preorderQuantities.length > 0
      ? preorderQuantities
      : modalItem && modalItem.stockCount > 0
        ? [modalItem.stockCount]
        : [];

  const handleOpenModal = (item: StockItem) => {
    setModalItem(item);
    const quantities = [10, 15, 30].filter((quantity) => quantity <= item.stockCount);
    setPreorderQty(quantities[quantities.length - 1] ?? item.stockCount);
    setCheckoutFailed(false);
    setResetaFilename('Attach prescription photo');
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
    const blockReason = checkoutBlockReason({
      ...checkoutDetails,
      quantity: preorderQty,
      stockCount: modalItem.stockCount,
      rxRequired: modalItem.rxRequired,
      hasRxImage: resetaUploadPath !== null,
    });
    if (blockReason) {
      showToast(CHECKOUT_BLOCK_MESSAGE[blockReason]);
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
      setActiveTab('orders');
      showToast(`Order ${created.orderNumber} sent to the pharmacy.`);
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handlePing = async (item: StockItem) => {
    const pingId = await pingBotica(item.id);
    if (!pingId) return;
    setPingTargetId(pingId);
    setChatChannel('pharma');
    setActiveTab('chats');
    showToast(`Ping sent to ${item.boticaName.split('—')[0].trim()}. Replies arrive here.`);
  };

  const handleSendPharma = (event: React.FormEvent) => {
    event.preventDefault();
    if (!pharmaTarget) {
      showToast('Ping a botica or place a pre-order to start a conversation.');
      return;
    }
    if (!pharmaInput.trim()) return;
    void sendThreadMessage(pharmaTarget, pharmaInput);
    setPharmaInput('');
  };

  const handleSendDriver = (event: React.FormEvent) => {
    event.preventDefault();
    if (!driverTarget) {
      showToast('The rider chat opens once a rider accepts your order.');
      return;
    }
    if (!driverInput.trim()) return;
    void sendThreadMessage(driverTarget, driverInput);
    setDriverInput('');
  };

  return (
    <section aria-label="Customer and Patient PWA" className="flex flex-col gap-gutter-lg">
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
        <CardSkeletonList count={3} label="Loading your account…" />
      ) : (
        <>
          {activeTab === 'home' && (
            <HomePanel
              name={customerProfile.name}
              searchQuery={searchQuery}
              activeOrder={activeOrder}
              stockItems={stockItems}
              reminders={reminders}
              seniorDiscount={seniorDiscount}
              onSearchChange={setSearchQuery}
              onOpenMedicines={() => {
                setMedicinesView('instock');
                setSelectedStoreId(null);
                setActiveTab('medicines');
              }}
              onOpenStores={() => {
                setMedicinesView('stores');
                setSelectedStoreId(null);
                setActiveTab('medicines');
              }}
              onOpenStore={(storeId) => {
                setMedicinesView('stores');
                setSelectedStoreId(storeId);
                setActiveTab('medicines');
                window.scrollTo({ top: 0 });
              }}
              onOpenWorldIndex={() => {
                setMedicinesView('directory');
                setSelectedStoreId(null);
                setActiveTab('medicines');
              }}
              onOpenOrders={() => setActiveTab('orders')}
              onOpenChats={() => setActiveTab('chats')}
              onOpenReminders={() => {
                setProfileSection('reminders');
                setActiveTab('profile');
              }}
              onQuickReminderTaken={(id) => {
                void markReminderTaken(id);
                showToast('Dose recorded. No alarm is scheduled.');
              }}
              onQuickReminderSnooze={(id) => {
                void snoozeReminder(id);
                showToast('Reminder snoozed for 15 minutes.');
              }}
              onQuickPreorder={handleOpenModal}
              onQuickPing={(item) => void handlePing(item)}
            />
          )}

          {activeTab === 'medicines' && (
            <CustomerMedicinesPanel
              searchQuery={searchQuery}
              seniorDiscount={seniorDiscount}
              stockItems={stockItems}
              loading={stockSearchLoading}
              initialSubView={medicinesView}
              initialStoreId={selectedStoreId}
              onSearchChange={setSearchQuery}
              onToggleSeniorDiscount={() => setSeniorDiscount(!seniorDiscount)}
              onPreorder={handleOpenModal}
              onPing={(item) => void handlePing(item)}
              onSubViewChange={setMedicinesView}
              onStoreChange={setSelectedStoreId}
            />
          )}

          {activeTab === 'chats' && (
            <CustomerChatsPanel
              chatChannel={chatChannel}
              activeOrder={activeOrder}
              driverChatOrder={driverChatOrder}
              driverChatOrders={driverChatOrders}
              pings={pings}
              effectivePingId={effectivePingId}
              pharmaTarget={pharmaTarget}
              driverTarget={driverTarget}
              pharmaMessages={pharmaMessages}
              driverMessages={driverMessages}
              pharmaInput={pharmaInput}
              driverInput={driverInput}
              onChannelChange={(channel) => {
                if (channel === 'driver') {
                  const order = resolveDriverChatOrder(resetaOrders, selectedOrderId);
                  if (order) {
                    setSelectedOrderId(order.id);
                    setDriverInput('');
                  }
                  void refreshOrders();
                }
                setChatChannel(channel);
              }}
              onSelectPing={setPingTargetId}
              onSelectDriverOrder={(orderId) => {
                setSelectedOrderId(orderId);
                setDriverInput('');
              }}
              onPharmaInputChange={setPharmaInput}
              onDriverInputChange={setDriverInput}
              onSendPharma={handleSendPharma}
              onSendDriver={handleSendDriver}
            />
          )}

          {activeTab === 'orders' && (
            <ActivityHistory
              role="customer"
              orders={resetaOrders}
              pings={pings}
              onReorder={(order) => {
                setSearchQuery(order.shortMed);
                setMedicinesView('instock');
                setSelectedStoreId(null);
                setActiveTab('medicines');
                showToast(`Showing available listings for ${order.shortMed}.`);
              }}
            />
          )}

          {activeTab === 'profile' && (
            <ProfilePanel
              profile={customerProfile}
              orders={resetaOrders}
              initialSection={profileSection}
              onSectionChange={setProfileSection}
              onSave={updateCustomerProfile}
              onLogout={onLogout}
              reminders={reminders}
              onAddReminder={addReminder}
              onMarkReminderTaken={markReminderTaken}
              onSnoozeReminder={snoozeReminder}
              onToast={showToast}
            />
          )}
        </>
      )}

      {/* Subtle dismissible compliance & scope footer */}
      {!noticeDismissed && (
        <footer className="flex items-start gap-2 rounded-lg border border-outline-variant bg-surface-container-low py-gutter-sm pl-gutter-md pr-2 text-on-surface-variant">
          <Info className="mt-1 size-4 shrink-0 text-outline" aria-hidden="true" />
          <p className="flex-1 self-center font-body text-xs leading-relaxed">
            Pharmacy staff verify original prescriptions and discount eligibility before release. Saved reminders do not sound alarms yet.
          </p>
          <button
            type="button"
            onClick={() => setNoticeDismissed(true)}
            aria-label="Dismiss notice"
            className="grid size-11 shrink-0 place-items-center rounded-md text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </footer>
      )}

      <BottomNavigation
        ariaLabel="Customer navigation"
        activeId={activeTab}
        items={[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'medicines', label: 'Medicines', icon: Pill },
          { id: 'orders', label: 'History', icon: History },
          { id: 'chats', label: 'Chats', icon: MessageSquare },
          { id: 'profile', label: 'Profile', icon: UserRound },
        ]}
        onSelect={(tab) => {
          if (tab === 'profile') setProfileSection('details');
          setActiveTab(tab);
        }}
      />

      {modalItem && (
        <PreorderModal
          item={modalItem}
          preorderQty={preorderQty}
          quantityChoices={quantityChoices}
          seniorDiscount={seniorDiscount}
          resetaFilename={resetaFilename}
          resetaUploadPath={resetaUploadPath}
          checkoutDetails={checkoutDetails}
          orderSubmitting={orderSubmitting}
          checkoutFailed={checkoutFailed}
          error={error}
          onClose={() => setModalItem(null)}
          onQtyChange={setPreorderQty}
          onDetailsChange={setCheckoutDetails}
          onResetaStateChange={(filename, path) => {
            setResetaFilename(filename);
            setResetaUploadPath(path);
          }}
          onNotify={showToast}
          onConfirm={() => void handleConfirmPreorder()}
        />
      )}

      <Toast message={toastMsg} />
    </section>
  );
};

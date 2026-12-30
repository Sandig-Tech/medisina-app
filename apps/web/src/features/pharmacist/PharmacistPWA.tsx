import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { ResetaOrder, threadKey, useMedisina } from '../../store/medisinaStore';
import {
  ActiveCustomerChat,
  AddStockModal,
  CustomerChatModal,
  InventoryPanel,
  OrdersPanel,
  PharmacistHeader,
  PharmacistTab,
  PrescriptionPreviewModal,
  PrescriptionsPanel,
} from './index';
import { useThreadRealtime } from '../../hooks/useThreadRealtime';
import { SalesPanel } from './SalesPanel';
import { PharmacistProfilePanel } from './PharmacistProfilePanel';
import { BottomNavigation } from '../shared/BottomNavigation';
import { AnimatePresence, motion } from 'motion/react';
import { enterMotion, toastMotion } from '../../lib/motion';

type OrdersView = 'orders' | 'prescriptions';

/** Pharmacist PWA workspace for order review, inventory, sales, and profile. */
export const PharmacistPWA: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const {
    loading,
    error,
    stockSearchLoading,
    refresh,
    searchQuery,
    setSearchQuery,
    stockItems,
    pings,
    resetaOrders,
    threads,
    publishStock,
    updateStockCount,
    respondToPing,
    verifyResetaOrder,
    rejectResetaOrder,
    loadingThreads,
    loadThread,
    sendThreadMessage,
    archiveOrder,
  } = useMedisina();
  const auth = useAuth();
  const pharmacyId =
    auth.state.status === 'signedIn' ? (auth.state.profile.pharmacy?.id ?? null) : null;

  const [activeTab, setActiveTab] = useState<PharmacistTab>('orders');
  const [ordersView, setOrdersView] = useState<OrdersView>('orders');
  const [smsFallbackActive, setSmsFallbackActive] = useState(false);
  const [isAddStockOpen, setIsAddStockOpen] = useState(false);
  const [expandedOrderIds, setExpandedOrderIds] = useState<string[]>([]);
  const [zoomedOrder, setZoomedOrder] = useState<ResetaOrder | null>(null);
  const [activeChatCustomer, setActiveChatCustomer] = useState<ActiveCustomerChat | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMsg(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!zoomedOrder && !activeChatCustomer && !isAddStockOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (zoomedOrder) setZoomedOrder(null);
      else if (activeChatCustomer) setActiveChatCustomer(null);
      else if (isAddStockOpen) setIsAddStockOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zoomedOrder, activeChatCustomer, isAddStockOpen]);

  const pendingOrdersCount = useMemo(
    () =>
      pings.filter((p) => p.status === 'pending').length +
      resetaOrders.filter((o) => o.rxStatus === 'needs_verification').length,
    [pings, resetaOrders]
  );

  const ownBoticaStock = useMemo(
    () => (pharmacyId ? stockItems.filter((s) => s.boticaId === pharmacyId) : []),
    [stockItems, pharmacyId]
  );

  const activeChatMessages = useMemo(
    () =>
      activeChatCustomer ? (threads[threadKey(activeChatCustomer.thread)] ?? []) : [],
    [activeChatCustomer, threads]
  );
  const activeChatThreadLoading = activeChatCustomer
    ? loadingThreads.includes(threadKey(activeChatCustomer.thread))
    : false;

  // Fetch the conversation when a chat opens (order channel or ping thread).
  useThreadRealtime(activeChatCustomer?.thread ?? null);

  useEffect(() => {
    if (activeChatCustomer) void loadThread(activeChatCustomer.thread);
  }, [activeChatCustomer, loadThread]);

  const toggleOrderExpanded = useCallback((orderId: string) => {
    setExpandedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  }, []);

  const handleViewRxInPrescriptions = useCallback((orderId: string) => {
    setActiveTab('orders');
    setOrdersView('prescriptions');
    setExpandedOrderIds((prev) => (prev.includes(orderId) ? prev : [...prev, orderId]));
  }, []);

  const handleToggleSmsFallback = useCallback(() => {
    setSmsFallbackActive((prev) => {
      const next = !prev;
      showToast(
        next ? 'SMS Fallback Active — replies routed via SMS' : 'SMS Ready — online sync active'
      );
      return next;
    });
  }, [showToast]);

  return (
    <section
      aria-label="Pharmacist PWA"
      className="relative flex min-h-[calc(100vh-9rem)] flex-col bg-surface sm:rounded-lg sm:border sm:border-outline-variant"
    >
      <PharmacistHeader
        pharmacyName={auth.state.status === 'signedIn' ? (auth.state.profile.pharmacy?.name ?? 'Account not linked') : 'Sign in required'}
        live={auth.live}
        smsFallbackActive={smsFallbackActive}
        onToggleSmsFallback={handleToggleSmsFallback}
      />

      <div className="flex-1 px-page-margin py-gutter-lg flex flex-col gap-gutter-lg pb-24">
        {loading && (
          <p role="status" className="text-center font-label text-label-sm text-on-surface-variant">
            Loading your botica's work…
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
              className="min-h-[44px] shrink-0 rounded-md border border-on-error-container/30 px-gutter-sm font-label text-label-sm text-on-error-container"
            >
              Retry
            </button>
          </div>
        )}
        <motion.div {...enterMotion} key={activeTab === 'orders' ? `orders-${ordersView}` : activeTab}>
          {activeTab === 'inventory' && (
            <InventoryPanel
              items={ownBoticaStock}
              searchQuery={searchQuery}
              loading={stockSearchLoading}
              onSearchChange={setSearchQuery}
              onOpenAddStock={() => setIsAddStockOpen(true)}
              onAdjustCount={updateStockCount}
            />
          )}

          {activeTab === 'orders' && (
            <>
              <div role="tablist" aria-label="Order work" className="grid grid-cols-2 gap-gutter-xs rounded-md border border-outline-variant bg-surface-container p-gutter-xs">
                {([
                  ['orders', `Orders (${pendingOrdersCount})`],
                  ['prescriptions', 'Prescription review'],
                ] as const).map(([view, label]) => (
                  <button key={view} type="button" role="tab" aria-selected={ordersView === view} onClick={() => setOrdersView(view)} className={`min-h-[44px] rounded-DEFAULT px-gutter-sm font-label text-label-sm ${ordersView === view ? 'bg-primary text-on-primary' : 'text-on-surface-variant'}`}>
                    {label}
                  </button>
                ))}
              </div>
              {ordersView === 'orders' ? (
            <OrdersPanel
              preOrders={resetaOrders}
              stockRequests={pings}
              smsFallbackActive={smsFallbackActive}
              onRespondToPing={respondToPing}
              onOpenChat={setActiveChatCustomer}
              onViewPrescription={handleViewRxInPrescriptions}
              onArchiveOrder={archiveOrder}
              onNotify={showToast}
            />
              ) : (
            <PrescriptionsPanel
              orders={resetaOrders}
              expandedOrderIds={expandedOrderIds}
              onToggleExpand={toggleOrderExpanded}
              onVerifyOrder={verifyResetaOrder}
              onRejectOrder={rejectResetaOrder}
              onZoomOrder={setZoomedOrder}
              onOpenChat={setActiveChatCustomer}
              onArchiveOrder={archiveOrder}
              onNotify={showToast}
            />
              )}
            </>
          )}

          {activeTab === 'sales' && <SalesPanel orders={resetaOrders} />}
          {activeTab === 'profile' && (
            <PharmacistProfilePanel
              profileName={auth.state.status === 'signedIn' ? auth.state.profile.name : ''}
              pharmacyName={
                auth.state.status === 'signedIn'
                  ? (auth.state.profile.pharmacy?.name ?? 'Account not linked')
                  : 'Sign in required'
              }
              onLogout={onLogout}
            />
          )}
        </motion.div>
      </div>

      <BottomNavigation
        ariaLabel="Pharmacist navigation"
        activeId={activeTab}
        items={[
          { id: 'orders', label: 'Orders', icon: 'receipt_long', badge: pendingOrdersCount },
          { id: 'inventory', label: 'Inventory', icon: 'inventory_2' },
          { id: 'sales', label: 'Sales', icon: 'point_of_sale' },
          { id: 'profile', label: 'Profile', icon: 'person' },
        ]}
        onSelect={setActiveTab}
      />

      <AnimatePresence>{isAddStockOpen && (
        <AddStockModal
          onClose={() => setIsAddStockOpen(false)}
          onPublish={publishStock}
          onNotify={showToast}
        />
      )}</AnimatePresence>

      <AnimatePresence>{activeChatCustomer && (
        <CustomerChatModal
          customer={activeChatCustomer}
          messages={activeChatMessages}
          threadLoading={activeChatThreadLoading}
          onSendMessage={(_customerId, text) => {
            if (activeChatCustomer) void sendThreadMessage(activeChatCustomer.thread, text);
          }}
          onClose={() => setActiveChatCustomer(null)}
        />
      )}</AnimatePresence>

      <AnimatePresence>{zoomedOrder && (
        <PrescriptionPreviewModal order={zoomedOrder} onClose={() => setZoomedOrder(null)} />
      )}</AnimatePresence>

      <AnimatePresence>{toastMsg && (
        <motion.div {...toastMotion}
          role="status"
          className="absolute bottom-4 left-4 right-4 z-50 bg-inverse-surface text-inverse-on-surface px-gutter-lg py-gutter-md rounded-md font-label text-label-sm text-center shadow-lg"
        >
          {toastMsg}
        </motion.div>
      )}</AnimatePresence>
    </section>
  );
};

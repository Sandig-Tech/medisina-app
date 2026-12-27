import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ClipboardList,
  History,
  Package,
  Receipt,
  UserRound,
} from 'lucide-react';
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
import { ActivityHistory } from '../shared/ActivityHistory';
import { CardSkeletonList } from '../shared/Skeleton';
import { Toast } from '../shared/Toast';

type OrdersView = 'preorders' | 'requests' | 'prescriptions';

const NAV_ITEMS = [
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'sales', label: 'Sales', icon: Receipt },
  { id: 'history', label: 'History', icon: History },
  { id: 'profile', label: 'Profile', icon: UserRound },
] as const;

/** Responsive Pharmacist workspace: left sidebar on desktop, bottom nav on mobile. */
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
    loadThread,
    sendThreadMessage,
  } = useMedisina();
  const auth = useAuth();
  const pharmacyId =
    auth.state.status === 'signedIn' ? (auth.state.profile.pharmacy?.id ?? null) : null;

  const [activeTab, setActiveTab] = useState<PharmacistTab>('orders');
  const [ordersView, setOrdersView] = useState<OrdersView>('preorders');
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
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const pendingPreOrdersCount = useMemo(
    () => resetaOrders.filter((order) => order.rxStatus === 'needs_verification').length,
    [resetaOrders]
  );
  const pendingPingsCount = useMemo(
    () => pings.filter((ping) => ping.status === 'pending').length,
    [pings]
  );
  const pendingOrdersCount = pendingPreOrdersCount + pendingPingsCount;

  const ownBoticaStock = useMemo(
    () => (pharmacyId ? stockItems.filter((item) => item.boticaId === pharmacyId) : []),
    [stockItems, pharmacyId]
  );

  const activeChatMessages = useMemo(
    () => (activeChatCustomer ? (threads[threadKey(activeChatCustomer.thread)] ?? []) : []),
    [activeChatCustomer, threads]
  );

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

  const pharmacyName =
    auth.state.status === 'signedIn'
      ? (auth.state.profile.pharmacy?.name ?? 'Account not linked')
      : 'Sign in required';

  return (
    <section aria-label="Pharmacist PWA" className="flex flex-col gap-gutter-lg lg:flex-row lg:items-start">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden w-60 shrink-0 flex-col gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest p-3 shadow-[var(--shadow-card)] lg:sticky lg:top-[76px] lg:flex">
        <p className="px-3 pb-1 pt-1 font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Pharmacy Console
        </p>
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          const badge = id === 'orders' ? pendingOrdersCount : undefined;
          return (
            <button
              key={id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => setActiveTab(id)}
              className={`flex min-h-[46px] items-center justify-between gap-2 rounded-lg px-3 font-label text-label-sm transition-colors ${
                isActive
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </span>
              {badge !== undefined && badge > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1.5 font-mono text-xs font-semibold text-on-error tabular-nums">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </button>
          );
        })}
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col gap-gutter-lg">
        <PharmacistHeader
          pharmacyName={pharmacyName}
          live={auth.live}
          smsFallbackActive={smsFallbackActive}
          onToggleSmsFallback={handleToggleSmsFallback}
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
          <CardSkeletonList count={4} label="Loading your botica's work…" />
        ) : (
          <>
            {activeTab === 'orders' && (
              <div className="flex flex-col gap-gutter-md">
                {/* Single flattened 3-way tab bar (replaces nested double tab bars) */}
                <div
                  role="tablist"
                  aria-label="Order queues"
                  className="grid grid-cols-3 gap-1 rounded-lg border border-outline-variant bg-surface-container p-1"
                >
                  {([
                    ['preorders', 'Pre-Orders', pendingPreOrdersCount],
                    ['requests', 'Stock Pings', pendingPingsCount],
                    ['prescriptions', 'Rx Review', pendingPreOrdersCount],
                  ] as const).map(([view, label, count]) => {
                    const selected = ordersView === view;
                    return (
                      <button
                        key={view}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setOrdersView(view)}
                        className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-1.5 font-label text-xs font-semibold whitespace-nowrap transition-colors sm:text-label-sm ${
                          selected
                            ? 'bg-surface-container-lowest text-primary shadow-[var(--shadow-xs)]'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        {count > 0 && (
                          <span
                            className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-xs tabular-nums ${
                              selected
                                ? 'bg-primary text-on-primary'
                                : 'bg-surface-container-high text-on-surface-variant'
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {ordersView === 'prescriptions' ? (
                  <PrescriptionsPanel
                    orders={resetaOrders}
                    expandedOrderIds={expandedOrderIds}
                    onToggleExpand={toggleOrderExpanded}
                    onVerifyOrder={verifyResetaOrder}
                    onRejectOrder={rejectResetaOrder}
                    onZoomOrder={setZoomedOrder}
                    onOpenChat={setActiveChatCustomer}
                    onNotify={showToast}
                  />
                ) : (
                  <OrdersPanel
                    activeSubTab={ordersView}
                    preOrders={resetaOrders}
                    stockRequests={pings}
                    smsFallbackActive={smsFallbackActive}
                    onRespondToPing={respondToPing}
                    onOpenChat={setActiveChatCustomer}
                    onViewPrescription={handleViewRxInPrescriptions}
                    onNotify={showToast}
                  />
                )}
              </div>
            )}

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

            {activeTab === 'sales' && <SalesPanel orders={resetaOrders} />}

            {activeTab === 'history' && (
              <ActivityHistory role="pharmacist" orders={resetaOrders} pings={pings} />
            )}

            {activeTab === 'profile' && (
              <PharmacistProfilePanel
                profileName={auth.state.status === 'signedIn' ? auth.state.profile.name : ''}
                pharmacyName={pharmacyName}
                onLogout={onLogout}
              />
            )}
          </>
        )}
      </div>

      {/* Mobile Bottom Navigation */}
      <BottomNavigation
        ariaLabel="Pharmacist navigation"
        activeId={activeTab}
        className="lg:hidden"
        items={[
          { id: 'orders', label: 'Orders', icon: ClipboardList, badge: pendingOrdersCount },
          { id: 'inventory', label: 'Inventory', icon: Package },
          { id: 'sales', label: 'Sales', icon: Receipt },
          { id: 'history', label: 'History', icon: History },
          { id: 'profile', label: 'Profile', icon: UserRound },
        ]}
        onSelect={setActiveTab}
      />

      {isAddStockOpen && (
        <AddStockModal
          onClose={() => setIsAddStockOpen(false)}
          onPublish={publishStock}
          onNotify={showToast}
        />
      )}

      {zoomedOrder && (
        <PrescriptionPreviewModal
          order={zoomedOrder}
          onClose={() => setZoomedOrder(null)}
        />
      )}

      {activeChatCustomer && (
        <CustomerChatModal
          customer={activeChatCustomer}
          messages={activeChatMessages}
          onSendMessage={(_customerId, text) => {
            void sendThreadMessage(activeChatCustomer.thread, text);
          }}
          onClose={() => setActiveChatCustomer(null)}
        />
      )}

      <Toast message={toastMsg} />
    </section>
  );
};

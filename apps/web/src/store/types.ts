import type { MessageRow } from './mappers';
/**
 * Store types — the shapes of all app state and the context contract.
 * Split from medisinaStore.tsx for readability. Re-exported by
 * medisinaStore.tsx so existing `import { StockItem } from '.../medisinaStore'`
 * keeps working.
 *
 * These are display shapes: mappers.ts converts API rows (the shared
 * contract) into them, so panels never parse raw database records.
 */

export interface StockItem {
  /** store_inventory uuid. */
  id: string;
  /** Shelf code shown in the pharmacist inventory (STK-XXXX). */
  stockCode: string;
  /** pharmacies uuid. */
  boticaId: string;
  boticaName: string;
  /** Pharmacy address — stands in for distance until PostGIS lands (B11). */
  addressLabel: string;
  medName: string;
  dosageNote: string;
  stockCount: number;
  basePrice: number;
  rxRequired: boolean;
  /** Derived from stock_count vs reorder_threshold. */
  status: 'confirmed' | 'low';
  /** Freshness label computed from confirmed_at ("Confirmed 4m ago"). */
  statusLabel: string;
  /** The signed-in customer already has an open ping on this item. */
  pingSent?: boolean;
  photoUrl?: string | null;
  genericName?: string;
  brandName?: string;
  dosageForm?: string;
  packagingUnit?: string;
  expiryDate?: string;
  batchNumber?: string;
  reorderThreshold?: number;
}

export interface StockPing {
  /** stock_pings uuid. */
  id: string;
  /** The customer who asked (users uuid). */
  customerId: string;
  customerName: string;
  /** Patient address from the profile — what the botica sees on the request. */
  patientLocation: string;
  /** store_inventory uuid this ping is about. */
  stockItemId: string;
  medLabel: string;
  timeAgo: string;
  createdAt: number;
  status: 'pending' | 'confirmed' | 'passed';
}

export interface ResetaOrder {
  /** orders_reservations uuid. */
  id: string;
  /** The customer who ordered (users uuid). */
  customerId: string;
  orderNumber: string;
  boticaName: string;
  boticaAddress: string;
  medSummary: string;
  shortMed: string;
  patientName: string;
  /** Rider name for the assigned order; absent until a rider accepts. */
  driverName?: string;
  caregiverName: string;
  dropoffAddress: string;
  contactPhone: string;
  totalPrice: number;
  seniorDiscountApplied: boolean;
  paymentNote: string;
  rxStatus: 'needs_verification' | 'verified' | 'rejected';
  driverAssigned: boolean;
  rejectionReason?: string;
  /** Storage path/URL of the uploaded reseta photo, when one was sent. */
  rxImageUrl?: string;
  createdAt: number;
  /** Set when staff archived this delivered order from the work list. */
  archivedAt?: number;
  deliveryStep: 1 | 2 | 3 | 4;
  confirmationRequestedAt?: number;
  confirmedAt?: number;
  confirmationMethod?: 'pin' | 'app';
  /** Present for customer/pharmacist views; the API never sends it to riders. */
  pickupPin?: string;
}

export interface DriverQueueTicket {
  /** Same uuid as the underlying order. */
  id: string;
  orderNumber: string;
  pickupName: string;
  pickupAddress: string;
  dropoffAddress: string;
  medSummary: string;
  patientName: string;
  totalPrice: number;
  deliveryStep: number;
  /** This driver already claimed the ticket (status dispatched). */
  accepted: boolean;
}

export interface PillReminder {
  /** medication_schedules uuid. */
  id: string;
  medName: string;
  /** Display schedule composed from dosage + interval_hours. */
  schedule: string;
  verifiedBy: string;
  status: 'pending' | 'taken' | 'snoozed';
  statusBadge: string;
}

export interface CustomerProfile {
  name: string;
  caregiverName: string;
  phone: string;
  address: string;
}

export interface CheckoutDetails {
  patientName: string;
  caregiverName: string;
  phone: string;
  dropoffAddress: string;
  paymentNote: string;
  /** Storage path returned by POST /uploads, when a reseta photo was captured. */
  rxImageUrl?: string;
}

export interface ChatMessage {
  /** chat_messages uuid. */
  id: string;
  /** users uuid of the sender. */
  senderId: string;
  /** senderId === signed-in user id — what the bubbles render on. */
  isSelf: boolean;
  text: string;
  timestamp: string;
  /** Raw sent_at, for ordering messages that arrive out of order. */
  sentAt: string;
}

/** Identifies one chat thread: an order channel, or a stock ping. */
export type ThreadTarget =
  | { kind: 'order'; orderId: string; channel: 'pharmacist_to_customer' | 'driver_to_customer' }
  | { kind: 'ping'; pingId: string };

export type PublishStockResult =
  | { success: true; stockCode: string }
  | { success: false; error: string };

export interface MedisinaState {
  /** True while the first backend load for the signed-in user is in flight. */
  loading: boolean;
  /** True while a debounced customer or pharmacist stock search is in flight. */
  stockSearchLoading: boolean;
  /** Last backend failure, shown as a banner; cleared on the next success. */
  error: string | null;
  /** Checkout preference (not stored server-side until an order is placed). */
  seniorDiscount: boolean;
  /** Medicine search box (local view state). */
  searchQuery: string;
  stockItems: StockItem[];
  pings: StockPing[];
  resetaOrders: ResetaOrder[];
  driverQueue: DriverQueueTicket[];
  reminders: PillReminder[];
  customerProfile: CustomerProfile;
  /** Loaded chat threads, keyed by threadKey() from mappers.ts. */
  threads: Record<string, ChatMessage[]>;
  /** Thread keys with a message fetch in flight, so panels can show loading instead of "no messages". */
  loadingThreads: string[];
  /** Order selected as the active delivery (local view state). */
  activeOrderId: string;
}

export interface MedisinaContextValue extends MedisinaState {
  /** Re-reads every list from the API. */
  refresh: () => Promise<void>;
  setSeniorDiscount: (val: boolean) => void;
  setSearchQuery: (q: string) => void;
  updateCustomerProfile: (profile: CustomerProfile) => Promise<void>;
  addReminder: (input: { medName: string; schedule: string }) => Promise<void>;
  /** Pings a botica about one shelf item; resolves to the new ping id, or null on failure. */
  pingBotica: (stockItemId: string) => Promise<string | null>;
  /** Returns the created order, or null when the API rejected it (state.error carries the reason). */
  createPreorder: (stockItem: StockItem, quantity: number, details?: CheckoutDetails) => Promise<ResetaOrder | null>;
  publishStock: (input: {
    medName: string;
    stockCount: number;
    unitPrice: number;
    dosage: string;
    attachToReminders: boolean;
    photoUrl?: string;
    genericName?: string;
    brandName?: string;
    dosageForm?: string;
    packagingUnit?: string;
    rxRequired?: boolean;
    expiryDate?: string;
    batchNumber?: string;
    reorderThreshold?: number;
  }) => Promise<PublishStockResult>;
  updateStockCount: (stockId: string, delta: number) => Promise<void>;
  respondToPing: (pingId: string, action: 'confirmed' | 'passed') => Promise<void>;
  verifyResetaOrder: (orderId: string) => Promise<void>;
  rejectResetaOrder: (orderId: string, reason: string) => Promise<void>;
  /** Hides a delivered order from the pharmacist work list (soft archive). */
  archiveOrder: (orderId: string) => Promise<void>;
  /** Advances the active run to step 4 (delivered). */
  advanceDeliveryStep: () => Promise<boolean>;
  /** Step 4: verifies the delivery PIN. false = wrong PIN or API failure. */
  confirmDelivery: (orderId: string, pin: string) => Promise<boolean>;
  /** Fetches only the signed-in user's order list without showing the full-page loader. */
  refreshOrders: () => Promise<void>;
  /** Claims a queue ticket (race-safe server-side). false = already taken. */
  acceptQueueTicket: (ticketId: string) => Promise<boolean>;
  declineQueueTicket: (ticketId: string) => Promise<boolean>;
  /** Releases an assigned run before pickup and returns it to the shared queue. */
  withdrawActiveRun: (orderId: string, reason: string) => Promise<boolean>;
  /** Local selection: marks a ticket as the active run. */
  activateQueueTicket: (ticketId: string) => void;
  markReminderTaken: (reminderId: string) => Promise<void>;
  snoozeReminder: (reminderId: string) => Promise<void>;
  /** Fetches a thread's messages into state.threads. */
  loadThread: (target: ThreadTarget) => Promise<void>;
  /** Merges a message delivered by Realtime into state.threads. */
  receiveThreadMessage: (target: ThreadTarget, row: MessageRow) => void;
  sendThreadMessage: (target: ThreadTarget, text: string) => Promise<void>;
}

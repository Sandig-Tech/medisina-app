/**
 * Mappers — the only place raw API rows become display shapes.
 * Panels never parse database records; they render `store/types.ts`.
 * All functions are pure so they stay unit-testable (mappers.test.ts).
 */

import type {
  ChatMessage,
  DriverQueueTicket,
  PillReminder,
  ResetaOrder,
  StockItem,
  StockPing,
  ThreadTarget,
} from './types';

/* ── Row shapes (supabase-js embeds: many-to-one comes back as an object,
   but the generated types often say array — `first()` normalizes) ────── */

export interface MedicineRow {
  generic_name?: string | null;
  brand_name?: string | null;
  dosage_strength?: string | null;
  form?: string | null;
  is_rx_required?: boolean | null;
}

export interface PharmacyRow {
  name?: string | null;
  address?: string | null;
}

export interface InventoryRow {
  id: string;
  pharmacy_id: string;
  stock_code?: string | null;
  photo_url?: string | null;
  stock_count: number;
  unit_price: number;
  recommended_dosage?: string | null;
  packaging_unit?: string | null;
  batch_number?: string | null;
  reorder_threshold?: number | null;
  expires_at?: string | null;
  confirmed_at: string;
  pharmacies?: PharmacyRow | PharmacyRow[] | null;
  medicines?: MedicineRow | MedicineRow[] | null;
}

export interface PingRow {
  id: string;
  user_id: string | null;
  inventory_id: string;
  status: 'pending' | 'confirmed' | 'passed';
  created_at: string;
  users?: { name?: string | null; address?: string | null } | { name?: string | null; address?: string | null }[] | null;
  store_inventory?: {
    medicines?: MedicineRow | MedicineRow[] | null;
  } | {
    medicines?: MedicineRow | MedicineRow[] | null;
  }[] | null;
}

export interface OrderRow {
  id: string;
  order_number: string;
  user_id: string;
  pharmacy_id: string;
  driver_id: string | null;
  quantity: number;
  senior_discount: boolean;
  reject_reason?: string | null;
  rx_image_url?: string | null;
  patient_name?: string | null;
  caregiver_name?: string | null;
  contact_phone?: string | null;
  dropoff_address?: string | null;
  payment_note?: string | null;
  status: 'pending_verification' | 'verified' | 'dispatched' | 'delivered' | 'cancelled' | 'draft';
  delivery_step: number;
  confirmation_requested_at?: string | null;
  confirmed_at?: string | null;
  confirmation_method?: 'pin' | 'app' | null;
  pickup_pin?: string | null;
  total_price: number;
  created_at: string;
  archived_at?: string | null;
  pharmacies?: PharmacyRow | PharmacyRow[] | null;
  driver?: { name?: string | null } | { name?: string | null }[] | null;
  store_inventory?: {
    unit_price?: number;
    medicines?: MedicineRow | MedicineRow[] | null;
  } | {
    unit_price?: number;
    medicines?: MedicineRow | MedicineRow[] | null;
  }[] | null;
}

export interface ReminderRow {
  id: string;
  medicine_name: string;
  dosage: string;
  interval_hours: number;
  verified_by?: string | null;
  status: 'pending' | 'taken' | 'snoozed';
  taken_at?: string | null;
}

export interface MessageRow {
  id: string;
  sender_id: string;
  message: string;
  sent_at: string;
}

/* ── Helpers ─────────────────────────────────────────────────────────── */

/** Unwrap a many-to-one embed that may arrive as object or one-element array. */
function first<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/** "just now" / "4m ago" / "2h ago" / "3d ago" from an ISO timestamp. */
export function timeAgo(iso: string | number | null | undefined): string {
  if (iso == null) return '—';
  const ms = typeof iso === 'number' ? iso : Date.parse(iso);
  if (Number.isNaN(ms)) return '—';
  const secs = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (secs < 60) return 'just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** "7:12 PM" — chat and reminder badge timestamps. */
function clockTime(iso: string | number | null | undefined): string {
  const ms = typeof iso === 'number' ? iso : Date.parse(iso ?? '');
  if (Number.isNaN(ms)) return '—';
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/** "Amlodipine 5mg" from a medicines embed. */
function medName(med: MedicineRow | null): string {
  if (!med?.generic_name) return 'Medicine';
  return [med.generic_name, med.dosage_strength].filter(Boolean).join(' ').trim();
}

/**
 * Key for state.threads — one entry per chat conversation.
 * Order threads carry the channel (two per order), ping threads are their own.
 */
export function threadKey(target: ThreadTarget): string {
  return target.kind === 'order'
    ? `order:${target.orderId}:${target.channel}`
    : `ping:${target.pingId}`;
}

/** Query string for GET /messages from a thread target. */
export function threadQuery(target: ThreadTarget): string {
  return target.kind === 'order'
    ? `order_id=${encodeURIComponent(target.orderId)}&channel=${target.channel}`
    : `ping_id=${encodeURIComponent(target.pingId)}&channel=pharmacist_to_customer`;
}

/** Shortens UUID-backed order references for display without changing stored identifiers. */
export function displayOrderNumber(orderNumber: string): string {
  const match = /^(#MDS-)([0-9A-F]{32})$/i.exec(orderNumber);
  if (!match) return orderNumber;
  return `${match[1]}${match[2].slice(0, 6)}`;
}

/* ── Row → display mappers ───────────────────────────────────────────── */

export function mapStockItem(row: InventoryRow): StockItem {
  const pharmacy = first(row.pharmacies);
  const med = first(row.medicines);
  const threshold = row.reorder_threshold ?? 10;
  const low = row.stock_count <= threshold;

  return {
    id: row.id,
    stockCode: row.stock_code ?? '—',
    boticaId: row.pharmacy_id,
    boticaName: pharmacy?.name ?? 'Botica',
    addressLabel: pharmacy?.address ?? '',
    medName: medName(med),
    dosageNote: row.recommended_dosage ?? '',
    stockCount: row.stock_count,
    basePrice: Number(row.unit_price),
    rxRequired: med?.is_rx_required ?? false,
    status: low ? 'low' : 'confirmed',
    statusLabel: low ? `Low · ${timeAgo(row.confirmed_at)}` : `Confirmed ${timeAgo(row.confirmed_at)}`,
    photoUrl: row.photo_url ?? null,
    genericName: med?.generic_name ?? undefined,
    brandName: med?.brand_name ?? undefined,
    dosageForm: med?.form ?? undefined,
    packagingUnit: row.packaging_unit ?? undefined,
    expiryDate: row.expires_at ?? undefined,
    batchNumber: row.batch_number ?? undefined,
    reorderThreshold: row.reorder_threshold ?? undefined,
  };
}

export function mapPing(row: PingRow): StockPing {
  const user = first(row.users);
  const inventory = first(row.store_inventory);
  const med = first(inventory?.medicines);

  return {
    id: row.id,
    customerId: row.user_id ?? '',
    customerName: user?.name ?? 'Customer',
    patientLocation: user?.address || 'Location not shared',
    stockItemId: row.inventory_id,
    medLabel: medName(med),
    timeAgo: timeAgo(row.created_at),
    createdAt: Date.parse(row.created_at),
    status: row.status,
  };
}

export function mapOrder(row: OrderRow, opts: { includePin: boolean }): ResetaOrder {
  const pharmacy = first(row.pharmacies);
  const driver = first(row.driver);
  const inventory = first(row.store_inventory);
  const med = first(inventory?.medicines);
  const shortMed = medName(med);

  const rxStatus: ResetaOrder['rxStatus'] =
    row.status === 'pending_verification'
      ? 'needs_verification'
      : row.status === 'cancelled'
        ? 'rejected'
        : 'verified';

  return {
    id: row.id,
    customerId: row.user_id,
    orderNumber: row.order_number,
    boticaName: pharmacy?.name ?? 'Botica',
    boticaAddress: pharmacy?.address ?? '',
    medSummary: `${shortMed} (${row.quantity})`,
    shortMed,
    patientName: row.patient_name ?? '',
    ...(driver?.name ? { driverName: driver.name } : {}),
    caregiverName: row.caregiver_name ?? '',
    dropoffAddress: row.dropoff_address ?? '',
    contactPhone: row.contact_phone ?? '',
    totalPrice: Number(row.total_price),
    seniorDiscountApplied: row.senior_discount,
    paymentNote: row.payment_note ?? '',
    rxStatus,
    driverAssigned: row.driver_id !== null,
    ...(row.reject_reason ? { rejectionReason: row.reject_reason } : {}),
    ...(row.rx_image_url ? { rxImageUrl: row.rx_image_url } : {}),
    createdAt: Date.parse(row.created_at),
    ...(row.archived_at ? { archivedAt: Date.parse(row.archived_at) } : {}),
    deliveryStep: (row.delivery_step as 1 | 2 | 3 | 4) ?? 1,
    ...(row.confirmation_requested_at ? { confirmationRequestedAt: Date.parse(row.confirmation_requested_at) } : {}),
    ...(row.confirmed_at ? { confirmedAt: Date.parse(row.confirmed_at) } : {}),
    ...(row.confirmation_method ? { confirmationMethod: row.confirmation_method } : {}),
    ...(opts.includePin && row.pickup_pin ? { pickupPin: row.pickup_pin } : {}),
  };
}

/** Queue tickets for a rider: open orders they can claim + the run they own. */
export function mapDriverQueue(rows: OrderRow[], viewerId: string): DriverQueueTicket[] {
  return rows
    .filter(
      (row) =>
        (row.status === 'verified' && !row.driver_id) ||
        (row.driver_id === viewerId && row.status === 'dispatched')
    )
    .map((row) => {
      const pharmacy = first(row.pharmacies);
      const inventory = first(row.store_inventory);
      const med = first(inventory?.medicines);
      return {
        id: row.id,
        orderNumber: `Order ${row.order_number}`,
        pickupName: pharmacy?.name ?? 'Botica',
        pickupAddress: pharmacy?.address ?? '',
        dropoffAddress: row.dropoff_address || 'Address pending',
        medSummary: `${medName(med)} (${row.quantity})`,
        patientName: row.patient_name ?? 'Patient',
        totalPrice: Number(row.total_price),
        deliveryStep: row.delivery_step,
        accepted: row.driver_id === viewerId,
      };
    });
}

export function mapReminder(row: ReminderRow): PillReminder {
  const statusBadge =
    row.status === 'taken'
      ? `Taken ${clockTime(row.taken_at)}`
      : row.status === 'snoozed'
        ? 'Snoozed'
        : `Every ${row.interval_hours}h`;

  return {
    id: row.id,
    medName: row.medicine_name,
    schedule: row.dosage,
    verifiedBy: row.verified_by ?? 'Added by you',
    status: row.status,
    statusBadge,
  };
}

export function mapMessage(row: MessageRow, viewerId: string): ChatMessage {
  return {
    id: row.id,
    senderId: row.sender_id,
    isSelf: row.sender_id === viewerId,
    text: row.message,
    timestamp: clockTime(row.sent_at),
    sentAt: row.sent_at,
  };
}

/** Union of two message lists by id, oldest first. */
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map([...current, ...incoming].map((message) => [message.id, message]));
  return [...byId.values()].sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt));
}

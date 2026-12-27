import { z } from 'zod';

/**
 * Shared contract for Medisina — the single source of truth for every shape
 * that crosses the client ⇄ API boundary. Both `apps/web` and `apps/api`
 * import from here so a change surfaces as a TypeScript error at every call
 * site instead of a runtime surprise.
 *
 * Mirrors the 8 core tables defined in `Medisina concept note.md` §7.3.
 */

/* ── Enums ─────────────────────────────────────────────────────────── */

export const UserRole = z.enum(['customer', 'pharmacist', 'driver', 'admin']);
export type UserRole = z.infer<typeof UserRole>;

export const OrderStatus = z.enum([
  'draft',
  'pending_verification',
  'verified',
  'dispatched',
  'delivered',
  'cancelled',
]);
export type OrderStatus = z.infer<typeof OrderStatus>;

export const DeliveryStep = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export type DeliveryStep = z.infer<typeof DeliveryStep>;

export const ChatChannel = z.enum(['pharmacist_to_customer', 'driver_to_customer']);
export type ChatChannel = z.infer<typeof ChatChannel>;

export const StockStatus = z.enum(['confirmed', 'low', 'out']);
export type StockStatus = z.infer<typeof StockStatus>;

export const PingStatus = z.enum(['pending', 'confirmed', 'passed']);
export type PingStatus = z.infer<typeof PingStatus>;

export const ReminderStatus = z.enum(['pending', 'taken', 'snoozed']);
export type ReminderStatus = z.infer<typeof ReminderStatus>;

/** A customer has 15 minutes to confirm an in-transit delivery request. */
export const DELIVERY_CONFIRMATION_TTL_MS = 15 * 60_000;

/* ── Domain records (DB rows) ──────────────────────────────────────── */

export const User = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  email: z.string().email(),
  role: UserRole,
  phone: z.string().nullable(),
  address: z.string().nullable(),
  caregiver_name: z.string().nullable(),
  created_at: z.string().datetime(),
});
export type User = z.infer<typeof User>;

export const Pharmacy = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  address: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
  fda_lto_number: z.string().min(1),
  pharmacist_prc_id: z.string().min(1),
  is_verified: z.boolean(),
  sms_fallback_active: z.boolean(),
});
export type Pharmacy = z.infer<typeof Pharmacy>;

export const Medicine = z.object({
  id: z.string().uuid(),
  generic_name: z.string().min(1),
  brand_name: z.string().nullable(),
  dosage_strength: z.string().min(1).nullable(),
  form: z.string().min(1).nullable(),
  is_rx_required: z.boolean(),
});
export type Medicine = z.infer<typeof Medicine>;

export const StoreInventory = z.object({
  id: z.string().uuid(),
  pharmacy_id: z.string().uuid(),
  medicine_id: z.string().uuid(),
  stock_code: z.string().nullable(),
  /** Storage path or absolute URL; resolved through GET /uploads when private. */
  photo_url: z.string().nullable(),
  stock_count: z.number().int().nonnegative(),
  unit_price: z.number().nonnegative(),
  recommended_dosage: z.string().nullable(),
  packaging_unit: z.string().nullable(),
  batch_number: z.string().nullable(),
  reorder_threshold: z.number().int().nonnegative().nullable(),
  expires_at: z.string().datetime().nullable(),
  confirmed_at: z.string().datetime(),
});
export type StoreInventory = z.infer<typeof StoreInventory>;

/** GET /stock — inventory search terms are matched against generic and brand names. */
export const StockSearchQuery = z.object({
  q: z.string().trim().max(120).optional(),
});
export type StockSearchQuery = z.infer<typeof StockSearchQuery>;

export const Order = z.object({
  id: z.string().uuid(),
  order_number: z.string().min(1),
  user_id: z.string().uuid(),
  pharmacy_id: z.string().uuid(),
  driver_id: z.string().uuid().nullable(),
  inventory_id: z.string().uuid().nullable(),
  quantity: z.number().int().positive(),
  senior_discount: z.boolean(),
  reject_reason: z.string().nullable(),
  /** Storage path or absolute URL for the uploaded reseta photo. */
  rx_image_url: z.string().nullable(),
  patient_name: z.string().nullable(),
  caregiver_name: z.string().nullable(),
  contact_phone: z.string().nullable(),
  dropoff_address: z.string().nullable(),
  payment_note: z.string().nullable(),
  status: OrderStatus,
  delivery_step: DeliveryStep,
  confirmation_requested_at: z.string().datetime().nullable(),
  confirmed_at: z.string().datetime().nullable(),
  confirmation_method: z.enum(['pin', 'app']).nullable(),
  pickup_pin: z.string().length(4),
  total_price: z.number().nonnegative(),
  created_at: z.string().datetime(),
});
export type Order = z.infer<typeof Order>;

export const ChatMessage = z.object({
  id: z.string().uuid(),
  /** Exactly one of order_id / ping_id identifies the thread (see 0005). */
  order_id: z.string().uuid().nullable(),
  ping_id: z.string().uuid().nullable(),
  sender_id: z.string().uuid(),
  channel: ChatChannel,
  message: z.string().min(1),
  sent_at: z.string().datetime(),
});
export type ChatMessage = z.infer<typeof ChatMessage>;

export const MedicationSchedule = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  medicine_name: z.string().min(1),
  dosage: z.string().min(1),
  interval_hours: z.number().positive(),
  start_time: z.string().datetime(),
  end_date: z.string().datetime().nullable(),
  is_active: z.boolean(),
  verified_by: z.string().nullable(),
  status: ReminderStatus,
  snoozed_until: z.string().datetime().nullable(),
  taken_at: z.string().datetime().nullable(),
});
export type MedicationSchedule = z.infer<typeof MedicationSchedule>;

export const AuditLog = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  action: z.string().min(1),
  record_id: z.string().min(1),
  timestamp: z.string().datetime(),
});
export type AuditLog = z.infer<typeof AuditLog>;

/* ── API request payloads ──────────────────────────────────────────── */

/** POST /pings — patient asks a botica to confirm live stock. */
export const PingRequest = z.object({
  inventory_id: z.string().uuid(),
});
export type PingRequest = z.infer<typeof PingRequest>;

export const MAX_MED_NAME_LENGTH = 80;
export const MAX_BRAND_NAME_LENGTH = 80;
export const MAX_DOSAGE_NOTE_LENGTH = 120;
export const MAX_BATCH_NUMBER_LENGTH = 50;
export const MAX_STOCK_COUNT = 1_000_000;
/** Matches Postgres `numeric(10,2)` upper bound so oversized prices fail cleanly in validation. */
export const MAX_UNIT_PRICE = 99_999_999.99;

/** POST /stock — pharmacist Picture-to-Stock publish (target <15s). */
export const PublishStockRequest = z.object({
  pharmacy_id: z.string().uuid(),
  med_name: z.string().trim().min(1, 'Enter the medicine name').max(MAX_MED_NAME_LENGTH, `Medicine name must be ${MAX_MED_NAME_LENGTH} characters or fewer`),
  stock_count: z.number().int('Quantity must be a whole number').positive('Quantity must be greater than zero').max(MAX_STOCK_COUNT, `Quantity cannot exceed ${MAX_STOCK_COUNT.toLocaleString()}`),
  unit_price: z
    .number()
    .positive('Unit price must be greater than zero')
    .max(MAX_UNIT_PRICE, `Unit price cannot exceed ₱${MAX_UNIT_PRICE.toLocaleString('en-US', { minimumFractionDigits: 2 })}`)
    .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, {
      message: 'Unit price can have at most 2 decimal places',
    }),
  dosage: z.string().trim().min(1, 'Enter the recommended dosage').max(MAX_DOSAGE_NOTE_LENGTH, `Dosage note must be ${MAX_DOSAGE_NOTE_LENGTH} characters or fewer`),
  /** Storage path or URL of the shelf photo, when one was captured. */
  photo_url: z.string().optional(),
  attach_to_reminders: z.boolean(),
  // Catalog details the capture screen collects (stored on medicines / inventory).
  generic_name: z.string().trim().min(1).max(MAX_MED_NAME_LENGTH, `Generic name must be ${MAX_MED_NAME_LENGTH} characters or fewer`).optional(),
  brand_name: z.string().trim().min(1).max(MAX_BRAND_NAME_LENGTH, `Brand name must be ${MAX_BRAND_NAME_LENGTH} characters or fewer`).optional(),
  dosage_form: z.string().min(1).optional(),
  packaging_unit: z.string().min(1).optional(),
  rx_required: z.boolean().optional(),
  expires_at: z.string().datetime().optional(),
  batch_number: z.string().trim().min(1).max(MAX_BATCH_NUMBER_LENGTH, `Batch number must be ${MAX_BATCH_NUMBER_LENGTH} characters or fewer`).optional(),
  reorder_threshold: z.number().int('Low-stock alert must be a whole number').nonnegative().max(MAX_STOCK_COUNT, `Low-stock alert cannot exceed ${MAX_STOCK_COUNT.toLocaleString()}`).optional(),
});
export type PublishStockRequest = z.infer<typeof PublishStockRequest>;

/** POST /orders — customer pre-order with reseta upload reference. */
export const CreateOrderRequest = z.object({
  inventory_id: z.string().uuid(),
  pharmacy_id: z.string().uuid(),
  quantity: z.number().int().positive(),
  /** Storage path or URL of the uploaded reseta photo. */
  rx_image_url: z.string().optional(),
  senior_discount: z.boolean(),
  // Delivery details the checkout sheet collects; the courier needs them.
  patient_name: z.string().trim().min(1).max(120),
  contact_phone: z.string().trim().min(1).max(40),
  dropoff_address: z.string().trim().min(1).max(300),
  caregiver_name: z.string().trim().max(120).optional(),
  payment_note: z.string().trim().max(120).optional(),
});
export type CreateOrderRequest = z.infer<typeof CreateOrderRequest>;

/** POST /orders/:id/verify — pharmacist reseta verification. */
export const VerifyOrderRequest = z
  .object({
    verified: z.boolean(),
    reason: z.string().trim().min(1).max(200).optional(),
  })
  .refine((v) => v.verified || !!v.reason, {
    message: 'A reason is required when rejecting a reseta',
    path: ['reason'],
  });
export type VerifyOrderRequest = z.infer<typeof VerifyOrderRequest>;

/** POST /messages — send a chat message on an order or ping thread. */
export const SendMessageRequest = z
  .object({
    order_id: z.string().uuid().optional(),
    ping_id: z.string().uuid().optional(),
    channel: ChatChannel,
    message: z.string().trim().min(1).max(1000),
  })
  .refine((v) => (v.order_id ? 1 : 0) + (v.ping_id ? 1 : 0) === 1, {
    message: 'Exactly one of order_id or ping_id is required',
  });
export type SendMessageRequest = z.infer<typeof SendMessageRequest>;

/** POST /reminders/:id/toggle — Taken / Snooze. */
export const ReminderActionRequest = z.object({
  action: z.enum(['taken', 'snoozed']),
  snooze_minutes: z.number().int().min(1).max(120).optional(), // snoozed only; default 10
});
export type ReminderActionRequest = z.infer<typeof ReminderActionRequest>;

/** GET /messages?order_id=&channel= — read one order's thread. */
export const ListMessagesQuery = z
  .object({
    order_id: z.string().uuid().optional(),
    ping_id: z.string().uuid().optional(),
    channel: ChatChannel,
  })
  .refine((v) => (v.order_id ? 1 : 0) + (v.ping_id ? 1 : 0) === 1, {
    message: 'Exactly one of order_id or ping_id is required',
  });
export type ListMessagesQuery = z.infer<typeof ListMessagesQuery>;

/**
 * PATCH /stock/:id — pharmacist adjusts shelf count / price / dosage.
 * Count changes are a delta (`stock_delta`): the server applies it to the
 * stored row, so a stale client copy cannot overwrite a concurrent edit.
 */
export const UpdateStockRequest = z
  .object({
    stock_delta: z.number().int().refine((v) => v !== 0, { message: 'stock_delta cannot be zero' }).optional(),
    unit_price: z
      .number()
      .nonnegative()
      .max(MAX_UNIT_PRICE, `Unit price cannot exceed ₱${MAX_UNIT_PRICE.toLocaleString('en-US', { minimumFractionDigits: 2 })}`)
      .optional(),
    recommended_dosage: z.string().trim().min(1).max(MAX_DOSAGE_NOTE_LENGTH).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });
export type UpdateStockRequest = z.infer<typeof UpdateStockRequest>;

/** POST /pings/:id/respond — pharmacist answers a stock ping. */
export const RespondPingRequest = z.object({
  status: z.enum(['confirmed', 'passed']),
});
export type RespondPingRequest = z.infer<typeof RespondPingRequest>;

/**
 * POST /orders/:id/step — driver advances delivery one step (2 picked up,
 * 3 in transit, 4 delivered). `pin` is required for step 4 only: the rider
 * collects the customer's 4-digit PIN at the door to confirm delivery.
 */
export const AdvanceDeliveryRequest = z.object({
  step: z.union([z.literal(2), z.literal(3), z.literal(4)]),
  pin: z.string().regex(/^\d{4}$/).optional(),
});
export type AdvanceDeliveryRequest = z.infer<typeof AdvanceDeliveryRequest>;

/** POST /orders/:id/withdraw — a driver can withdraw an assigned run before pickup. */
export const WithdrawDriverRunRequest = z.object({
  reason: z.string().trim().min(1).max(300),
});
export type WithdrawDriverRunRequest = z.infer<typeof WithdrawDriverRunRequest>;

/** POST /reminders — customer self-service, or a pharmacist attaching one (P3). */
export const CreateReminderRequest = z.object({
  user_id: z.string().uuid().optional(), // pharmacist only: the patient
  medicine_name: z.string().min(1),
  dosage: z.string().min(1),
  interval_hours: z.number().positive(),
  start_time: z.string().datetime().optional(),
  end_date: z.string().datetime().nullable().optional(),
});
export type CreateReminderRequest = z.infer<typeof CreateReminderRequest>;

/** PATCH /me — customer profile fields (phone, address, caregiver). */
export const UpdateProfileRequest = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    phone: z.string().trim().max(40).optional(),
    address: z.string().trim().max(300).optional(),
    caregiver_name: z.string().trim().max(120).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequest>;

/** PATCH /pharmacies/me — pharmacist toggles low-signal SMS fallback. */
export const UpdatePharmacyRequest = z.object({
  sms_fallback_active: z.boolean(),
});
export type UpdatePharmacyRequest = z.infer<typeof UpdatePharmacyRequest>;

/* ── API envelopes ─────────────────────────────────────────────────── */

export const ApiError = z.object({
  error: z.string(),
  code: z.string(),
});
export type ApiError = z.infer<typeof ApiError>;

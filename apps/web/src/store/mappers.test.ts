import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  mapDriverQueue,
  mapMessage,
  mapOrder,
  mapPing,
  mapReminder,
  mapStockItem,
  displayOrderNumber,
  threadKey,
  threadQuery,
  timeAgo,
} from './mappers';

// Mappers are the client's whole data layer now: they turn API rows into the
// shapes panels render. Raw rows below mirror what GET /stock, /pings,
// /orders, /reminders and /messages depend on migrations 0001-0008.

const NOW = Date.now();
const iso = (msAgo: number) => new Date(NOW - msAgo).toISOString();

test('timeAgo labels freshness in minutes, hours and days', () => {
  assert.equal(timeAgo(iso(5_000)), 'just now');
  assert.equal(timeAgo(iso(4 * 60_000)), '4m ago');
  assert.equal(timeAgo(iso(3 * 3_600_000)), '3h ago');
  assert.equal(timeAgo(iso(2 * 86_400_000)), '2d ago');
  assert.equal(timeAgo(null), '—');
});

test('threadKey and threadQuery distinguish order channels from ping threads', () => {
  const orderPharma = { kind: 'order' as const, orderId: 'o1', channel: 'pharmacist_to_customer' as const };
  const orderDriver = { kind: 'order' as const, orderId: 'o1', channel: 'driver_to_customer' as const };
  const ping = { kind: 'ping' as const, pingId: 'p1' };

  assert.equal(threadKey(orderPharma), 'order:o1:pharmacist_to_customer');
  assert.equal(threadKey(orderDriver), 'order:o1:driver_to_customer');
  assert.equal(threadKey(ping), 'ping:p1');
  assert.notEqual(threadKey(orderPharma), threadKey(orderDriver));

  assert.equal(threadQuery(orderPharma), 'order_id=o1&channel=pharmacist_to_customer');
  assert.equal(threadQuery(ping), 'ping_id=p1&channel=pharmacist_to_customer');
});

test('displayOrderNumber compacts UUID references but preserves other order formats', () => {
  assert.equal(
    displayOrderNumber('#MDS-9BA9DAC0DA5349BA8B1960C20A377B74'),
    '#MDS-9BA9DA'
  );
  assert.equal(displayOrderNumber('#MDS-TEST-001'), '#MDS-TEST-001');
});

test('mapStockItem derives low status across the reorder threshold with a freshness label', () => {
  const base = {
    id: 'inv-1',
    pharmacy_id: 'ph-1',
    stock_code: 'STK-1001',
    photo_url: null,
    stock_count: 42,
    unit_price: 6.5,
    recommended_dosage: '1 tablet daily',
    packaging_unit: 'Per Tab/Cap',
    batch_number: 'BN-2601',
    reorder_threshold: 15,
    expires_at: '2027-09-30',
    confirmed_at: iso(4 * 60_000),
    pharmacies: { name: 'Botica San Jose', address: 'Sayre Hwy' },
    medicines: {
      generic_name: 'Amlodipine',
      brand_name: null,
      dosage_strength: '5mg',
      form: 'Tablet',
      is_rx_required: true,
    },
  };

  const ok = mapStockItem(base);
  assert.equal(ok.medName, 'Amlodipine 5mg');
  assert.equal(ok.status, 'confirmed');
  assert.equal(ok.statusLabel, 'Confirmed 4m ago');
  assert.equal(ok.rxRequired, true);
  assert.equal(ok.boticaName, 'Botica San Jose');
  assert.equal(ok.addressLabel, 'Sayre Hwy');

  const low = mapStockItem({ ...base, stock_count: 15 });
  assert.equal(low.status, 'low');
  assert.equal(low.statusLabel.startsWith('Low ·'), true);
});

test('mapOrder maps statuses to rx views and hides the pickup PIN from riders', () => {
  const row = {
    id: 'ord-1',
    order_number: '#MDS-4082',
    user_id: 'u1',
    pharmacy_id: 'ph-1',
    driver_id: null,
    quantity: 30,
    senior_discount: true,
    reject_reason: null,
    rx_image_url: null,
    patient_name: 'Lourdes Santos',
    caregiver_name: 'Maria Santos',
    contact_phone: '09170000000',
    dropoff_address: 'Purok 4, Valencia City',
    payment_note: 'COD',
    status: 'pending_verification' as const,
    delivery_step: 1,
    confirmation_requested_at: null,
    confirmed_at: null,
    confirmation_method: null,
    pickup_pin: '4819',
    total_price: 132,
    created_at: iso(60_000),
    pharmacies: { name: 'Botica San Jose', address: 'Sayre Hwy' },
    store_inventory: {
      unit_price: 5.5,
      medicines: { generic_name: 'Metformin', dosage_strength: '500mg' },
    },
  };

  const forCustomer = mapOrder(row, { includePin: true });
  assert.equal(forCustomer.rxStatus, 'needs_verification');
  assert.equal(forCustomer.medSummary, 'Metformin 500mg (30)');
  assert.equal(forCustomer.pickupPin, '4819');
  assert.equal(forCustomer.driverAssigned, false);
  assert.equal(forCustomer.patientName, 'Lourdes Santos');

  const forRider = mapOrder(row, { includePin: false });
  assert.equal(forRider.pickupPin, undefined);

  const confirmedRow = {
    ...row,
    status: 'delivered' as const,
    delivery_step: 4,
    confirmation_requested_at: '2026-12-26T11:45:00.000Z',
    confirmed_at: '2026-12-26T11:50:00.000Z',
    confirmation_method: 'app' as const,
  };
  const customerConfirmation = mapOrder(confirmedRow, { includePin: true });
  const riderConfirmation = mapOrder(confirmedRow, { includePin: false });
  assert.equal(customerConfirmation.confirmationMethod, 'app');
  assert.equal(customerConfirmation.confirmationRequestedAt, Date.parse(confirmedRow.confirmation_requested_at));
  assert.equal(customerConfirmation.confirmedAt, Date.parse(confirmedRow.confirmed_at));
  assert.equal(riderConfirmation.confirmationMethod, 'app');
  assert.equal(riderConfirmation.pickupPin, undefined);

  assert.equal(mapOrder({ ...row, status: 'verified' as const }, { includePin: true }).rxStatus, 'verified');
  assert.equal(mapOrder({ ...row, status: 'dispatched' as const }, { includePin: true }).rxStatus, 'verified');
  assert.equal(mapOrder({ ...row, driver_id: 'rider-1', status: 'dispatched' as const }, { includePin: true }).driverAssigned, true);
  assert.equal(mapOrder({ ...row, status: 'cancelled' as const }, { includePin: true }).rxStatus, 'rejected');
});

test('mapOrder maps the rider name from the driver embed and omits it when unassigned', () => {
  const base = {
    id: 'ord-1',
    order_number: '#MDS-4082',
    user_id: 'u1',
    pharmacy_id: 'ph-1',
    driver_id: null,
    quantity: 30,
    senior_discount: true,
    reject_reason: null,
    rx_image_url: null,
    patient_name: 'Lourdes Santos',
    caregiver_name: 'Maria Santos',
    contact_phone: '09170000000',
    dropoff_address: 'Purok 4, Valencia City',
    payment_note: 'COD',
    status: 'verified' as const,
    delivery_step: 1,
    confirmation_requested_at: null,
    confirmed_at: null,
    confirmation_method: null,
    pickup_pin: '4819',
    total_price: 132,
    created_at: iso(60_000),
    pharmacies: { name: 'Botica San Jose', address: 'Sayre Hwy' },
    store_inventory: {
      unit_price: 5.5,
      medicines: { generic_name: 'Metformin', dosage_strength: '500mg' },
    },
  };

  const unassigned = mapOrder(base, { includePin: true });
  assert.equal(unassigned.driverName, undefined);
  assert.equal(unassigned.driverAssigned, false);

  const assigned = mapOrder(
    { ...base, driver_id: 'rider-1', driver: { name: 'Jose Reyes' } },
    { includePin: true }
  );
  assert.equal(assigned.driverName, 'Jose Reyes');
  assert.equal(assigned.driverAssigned, true);
});

test('mapDriverQueue lists open tickets and multiple assigned runs with route details', () => {
  const open = {
    id: 'ord-open',
    order_number: '#MDS-4084',
    user_id: 'u1',
    pharmacy_id: 'ph-1',
    driver_id: null,
    quantity: 21,
    senior_discount: false,
    status: 'verified' as const,
    delivery_step: 1,
    total_price: 262.5,
    created_at: iso(120_000),
    dropoff_address: 'Purok 4, Valencia City',
    patient_name: 'Aling Rosa',
    pharmacies: { name: 'Sayre Highway Pharmacy', address: 'Sayre Hwy' },
    store_inventory: { medicines: { generic_name: 'Amoxicillin', dosage_strength: '500mg' } },
  };
  const mine = {
    ...open,
    id: 'ord-mine',
    order_number: '#MDS-4085',
    driver_id: 'rider-1',
    status: 'dispatched' as const,
  };
  const mineInTransit = {
    ...mine,
    id: 'ord-mine-2',
    order_number: '#MDS-4086',
    delivery_step: 3,
  };
  const takenByOther = { ...open, id: 'ord-other', driver_id: 'rider-2', status: 'dispatched' as const };

  const queue = mapDriverQueue([open, mine, mineInTransit, takenByOther], 'rider-1');
  assert.deepEqual(
    queue.map((t) => t.id),
    ['ord-open', 'ord-mine', 'ord-mine-2']
  );
  assert.equal(queue[0].accepted, false);
  assert.equal(queue[0].pickupName, 'Sayre Highway Pharmacy');
  assert.equal(queue[0].pickupAddress, 'Sayre Hwy');
  assert.equal(queue[0].dropoffAddress, 'Purok 4, Valencia City');
  assert.equal(queue[0].medSummary, 'Amoxicillin 500mg (21)');
  assert.equal(queue[1].accepted, true);
  assert.equal(queue[1].orderNumber, 'Order #MDS-4085');
  assert.equal(queue[1].deliveryStep, 1);
  assert.equal(queue[2].accepted, true);
  assert.equal(queue[2].deliveryStep, 3);
});

test('mapPing, mapReminder and mapMessage build the labels panels show', () => {
  const ping = mapPing({
    id: 'p1',
    user_id: 'u1',
    inventory_id: 'inv-1',
    status: 'pending',
    created_at: iso(60_000),
    users: { name: 'Lola Rosa', address: 'Maramag Poblacion' },
    store_inventory: { medicines: { generic_name: 'Losartan', dosage_strength: '50mg' } },
  });
  assert.equal(ping.customerName, 'Lola Rosa');
  assert.equal(ping.patientLocation, 'Maramag Poblacion');
  assert.equal(ping.medLabel, 'Losartan 50mg');
  assert.equal(ping.timeAgo, '1m ago');

  const taken = mapReminder({
    id: 'r1',
    medicine_name: 'Metformin 500mg',
    dosage: '1 tablet after dinner',
    interval_hours: 24,
    verified_by: null,
    status: 'taken',
    taken_at: iso(0),
  });
  assert.equal(taken.statusBadge.startsWith('Taken '), true);
  assert.equal(taken.verifiedBy, 'Added by you');

  const pending = mapReminder({
    id: 'r2',
    medicine_name: 'Amlodipine 5mg',
    dosage: '1 tablet daily',
    interval_hours: 12,
    verified_by: 'Botica San Jose',
    status: 'pending',
  });
  assert.equal(pending.statusBadge, 'Every 12h');

  const self = mapMessage(
    { id: 'm1', sender_id: 'me', message: 'Hello', sent_at: iso(0) },
    'me'
  );
  assert.equal(self.isSelf, true);
  assert.equal(self.text, 'Hello');
  const other = mapMessage(
    { id: 'm2', sender_id: 'them', message: 'Hi', sent_at: iso(0) },
    'me'
  );
  assert.equal(other.isSelf, false);
});

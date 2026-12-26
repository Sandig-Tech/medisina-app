import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkoutBlockReason } from './customerCheckout';

const base = {
  patientName: 'Maria Santos',
  phone: '09171234567',
  dropoffAddress: '12 Mabini St',
  quantity: 10,
  stockCount: 30,
  rxRequired: false,
  hasRxImage: false,
};

test('valid OTC order passes', () => {
  assert.equal(checkoutBlockReason(base), null);
});

test('blank recipient details block checkout', () => {
  assert.equal(checkoutBlockReason({ ...base, phone: '  ' }), 'missing_details');
});

test('quantity above stock blocks checkout', () => {
  assert.equal(checkoutBlockReason({ ...base, quantity: 31, stockCount: 30 }), 'quantity_out_of_stock');
});

test('zero or fractional quantity blocks checkout', () => {
  assert.equal(checkoutBlockReason({ ...base, quantity: 0 }), 'quantity_out_of_stock');
  assert.equal(checkoutBlockReason({ ...base, quantity: 2.5 }), 'quantity_out_of_stock');
});

test('rx-required medicine without a photo blocks checkout', () => {
  assert.equal(checkoutBlockReason({ ...base, rxRequired: true }), 'rx_image_required');
});

test('rx-required medicine with a photo passes', () => {
  assert.equal(checkoutBlockReason({ ...base, rxRequired: true, hasRxImage: true }), null);
});

test('missing details outrank the rx photo rule', () => {
  assert.equal(
    checkoutBlockReason({ ...base, rxRequired: true, patientName: '' }),
    'missing_details'
  );
});

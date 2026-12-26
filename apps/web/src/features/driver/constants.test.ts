import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DELIVERY_CONFIRMATION_TTL_MS } from '@medisina/shared';
import { deliveryConfirmationState } from '../../store/deliveryConfirmation';

test('delivery confirmation state expires after 15 minutes and confirmed state wins', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');
  assert.equal(deliveryConfirmationState(undefined, undefined, now), 'not_requested');
  assert.equal(deliveryConfirmationState(now - DELIVERY_CONFIRMATION_TTL_MS + 1, undefined, now), 'pending');
  assert.equal(deliveryConfirmationState(now - DELIVERY_CONFIRMATION_TTL_MS, undefined, now), 'expired');
  assert.equal(deliveryConfirmationState(now - DELIVERY_CONFIRMATION_TTL_MS * 2, now, now), 'confirmed');
});

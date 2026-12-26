import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDefaultExpiryDate } from './utils';

test('default FEFO date is a valid future calendar date', () => {
  const expiry = getDefaultExpiryDate();
  assert.match(expiry, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(new Date(expiry).getTime() > Date.now());
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPinRequestMessage } from './constants';

test('PIN request asks for the delivery PIN without claiming delivery is complete', () => {
  const message = buildPinRequestMessage('Alex', '#MDS-1234');

  assert.match(message, /ready to complete delivery/);
  assert.match(message, /4-digit delivery PIN/);
  assert.doesNotMatch(message, /have delivered|pickup PIN/i);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPinRequestMessage, PIN_REQUEST_COOLDOWN_SECONDS } from './constants';

test('PIN request asks the customer to share the code at handoff, not in chat', () => {
  const message = buildPinRequestMessage('Alex', '#MDS-1234');

  assert.match(message, /4-digit pickup PIN/);
  assert.match(message, /tell me at handoff/);
  assert.match(message, /do not send the PIN in chat/);
  assert.equal(PIN_REQUEST_COOLDOWN_SECONDS, 30);
});

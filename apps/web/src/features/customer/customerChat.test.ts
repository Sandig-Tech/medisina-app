import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveDriverChatOrder } from './customerChat';

const order = (id: string, driverAssigned: boolean, deliveryStep: 1 | 2 | 3 | 4 = 1) => ({
  id,
  driverAssigned,
  deliveryStep,
});

test('driver chat keeps the selected assigned order', () => {
  const assigned = order('assigned', true, 3);
  assert.equal(resolveDriverChatOrder([order('newest-unassigned', false), assigned], assigned.id), assigned);
});

test('driver chat switches from an unassigned order to the first assigned order', () => {
  const assigned = order('assigned', true, 1);
  assert.equal(resolveDriverChatOrder([order('unassigned', false), assigned], 'unassigned'), assigned);
});

test('driver chat has no target until a rider is assigned', () => {
  assert.equal(resolveDriverChatOrder([order('waiting', false)], 'waiting'), undefined);
});

test('a delivered order remains available as readable driver chat history', () => {
  const delivered = order('delivered', true, 4);
  assert.equal(resolveDriverChatOrder([delivered], delivered.id), delivered);
});

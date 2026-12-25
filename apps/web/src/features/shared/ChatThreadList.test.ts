import test from 'node:test';
import assert from 'node:assert/strict';
import { dedupeMessages } from '../../store/mappers';
import { filterAndSortThreads, type ThreadSummary } from './ChatThreadList';

test('dedupeMessages drops duplicate message ids while preserving order', () => {
  const result = dedupeMessages([
    { id: 'fb937bc9-8dc0-4f2f-91d4-118aa226e893', senderId: 'u1', isSelf: true, text: 'First', timestamp: '1:00 AM' },
    { id: 'second', senderId: 'u2', isSelf: false, text: 'Reply', timestamp: '1:01 AM' },
    { id: 'fb937bc9-8dc0-4f2f-91d4-118aa226e893', senderId: 'u1', isSelf: true, text: 'Duplicate', timestamp: '1:00 AM' },
  ]);
  assert.deepEqual(
    result.map((m) => [m.id, m.text]),
    [
      ['fb937bc9-8dc0-4f2f-91d4-118aa226e893', 'First'],
      ['second', 'Reply'],
    ]
  );
});

const SAMPLE_THREADS: ThreadSummary[] = [
  {
    key: 'order:1:pharmacist_to_customer',
    target: { kind: 'order', orderId: '1', channel: 'pharmacist_to_customer' },
    title: 'Oldest Open',
    subtitle: '#MDS-1',
    lastActivityMs: 1000,
    closed: false,
  },
  {
    key: 'order:2:pharmacist_to_customer',
    target: { kind: 'order', orderId: '2', channel: 'pharmacist_to_customer' },
    title: 'Newest Closed',
    subtitle: '#MDS-2',
    lastActivityMs: 3000,
    closed: true,
  },
  {
    key: 'ping:3',
    target: { kind: 'ping', pingId: '3' },
    title: 'Middle Open',
    subtitle: 'Stock ping',
    lastActivityMs: 2000,
    closed: false,
  },
];

test('filterAndSortThreads filters by status and sorts recent or oldest', () => {
  assert.deepEqual(
    filterAndSortThreads(SAMPLE_THREADS, 'all', 'recent').map((t) => t.title),
    ['Newest Closed', 'Middle Open', 'Oldest Open']
  );
  assert.deepEqual(
    filterAndSortThreads(SAMPLE_THREADS, 'open', 'recent').map((t) => t.title),
    ['Middle Open', 'Oldest Open']
  );
  assert.deepEqual(
    filterAndSortThreads(SAMPLE_THREADS, 'open', 'oldest').map((t) => t.title),
    ['Oldest Open', 'Middle Open']
  );
  assert.deepEqual(
    filterAndSortThreads(SAMPLE_THREADS, 'closed', 'recent').map((t) => t.title),
    ['Newest Closed']
  );
});

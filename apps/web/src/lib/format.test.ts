import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatExpiryDate, formatOrderNumber } from './format';

describe('formatOrderNumber', () => {
  it('returns trimmed order number when length is 14 or less', () => {
    assert.equal(formatOrderNumber('#MDS-1001'), '#MDS-1001');
    assert.equal(formatOrderNumber('  #MDS-1001  '), '#MDS-1001');
    assert.equal(formatOrderNumber('#MDS-123456789'), '#MDS-123456789');
  });

  it('abbreviates order numbers longer than 14 characters', () => {
    assert.equal(formatOrderNumber('#MDS-7576123492D8'), '#MDS-7576…92D8');
    assert.equal(formatOrderNumber('  #MDS-7576ABCD-92D8  '), '#MDS-7576…92D8');
  });

  it('returns empty string for empty or whitespace-only input', () => {
    assert.equal(formatOrderNumber(''), '');
    assert.equal(formatOrderNumber('   '), '');
  });
});

describe('formatExpiryDate', () => {
  it('returns empty string when input is missing or empty', () => {
    assert.equal(formatExpiryDate(undefined), '');
    assert.equal(formatExpiryDate(''), '');
  });

  it('formats valid ISO dates as short month and year in UTC', () => {
    assert.equal(formatExpiryDate('2027-12-15'), 'Dec 2027');
    assert.equal(formatExpiryDate('2027-12-31T23:59:59Z'), 'Dec 2027');
    assert.equal(formatExpiryDate('2027-01-01T00:00:00Z'), 'Jan 2027');
  });

  it('returns the original string when input is not a valid date', () => {
    assert.equal(formatExpiryDate('not-a-date'), 'not-a-date');
  });
});

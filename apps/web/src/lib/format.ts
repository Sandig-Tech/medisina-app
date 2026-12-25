export function formatOrderNumber(orderNumber: string): string {
  const trimmed = orderNumber.trim();
  if (trimmed.length <= 14) return trimmed;
  return `${trimmed.slice(0, 9)}…${trimmed.slice(-4)}`;
}

export function formatExpiryDate(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

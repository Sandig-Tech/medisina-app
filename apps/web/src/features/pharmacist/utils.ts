/** Returns an ISO YYYY-MM-DD date 1 year ahead as a default FEFO expiry date. */
export function getDefaultExpiryDate(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().split('T')[0];
}

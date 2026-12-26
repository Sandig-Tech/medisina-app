import { DELIVERY_CONFIRMATION_TTL_MS } from '@medisina/shared';

export type DeliveryConfirmationState = 'not_requested' | 'pending' | 'expired' | 'confirmed';

export function deliveryConfirmationState(
  requestedAt?: number,
  confirmedAt?: number,
  now = Date.now()
): DeliveryConfirmationState {
  if (confirmedAt !== undefined) return 'confirmed';
  if (requestedAt === undefined) return 'not_requested';
  return now - requestedAt < DELIVERY_CONFIRMATION_TTL_MS ? 'pending' : 'expired';
}

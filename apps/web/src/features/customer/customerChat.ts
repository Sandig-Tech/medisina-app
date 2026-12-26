import type { ResetaOrder } from '../../store/types';

type DriverChatOrder = Pick<ResetaOrder, 'id' | 'driverAssigned' | 'deliveryStep'>;

/** Keep the selected rider thread when possible, otherwise use the first assigned order. */
export function resolveDriverChatOrder<T extends DriverChatOrder>(
  orders: readonly T[],
  selectedOrderId: string
): T | undefined {
  const assignedOrders = orders.filter((order) => order.driverAssigned);
  return assignedOrders.find((order) => order.id === selectedOrderId) ?? assignedOrders[0];
}

/**
 * Pure pre-order validation so the checkout rule is testable without a DOM.
 * The API enforces the same rules — see POST /orders.
 */
export type CheckoutBlockReason =
  | 'missing_details'
  | 'quantity_out_of_stock'
  | 'rx_image_required';

export function checkoutBlockReason(input: {
  patientName: string;
  phone: string;
  dropoffAddress: string;
  quantity: number;
  stockCount: number;
  rxRequired: boolean;
  hasRxImage: boolean;
}): CheckoutBlockReason | null {
  if (!input.patientName.trim() || !input.phone.trim() || !input.dropoffAddress.trim()) {
    return 'missing_details';
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > input.stockCount) {
    return 'quantity_out_of_stock';
  }
  if (input.rxRequired && !input.hasRxImage) {
    return 'rx_image_required';
  }
  return null;
}

export const CHECKOUT_BLOCK_MESSAGE: Record<CheckoutBlockReason, string> = {
  missing_details: 'Enter the recipient, phone number, and delivery address.',
  quantity_out_of_stock: 'Choose a quantity that is currently in stock.',
  rx_image_required: 'A prescription photo is required for this medicine before ordering.',
};

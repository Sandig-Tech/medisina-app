export const PIN_REQUEST_COOLDOWN_SECONDS = 30;

export function buildPinRequestMessage(
  driverName: string,
  orderNumber: string
): string {
  return `Hi, this is ${driverName}, your rider. I'm ready to complete delivery for order ${orderNumber}. Please share your 4-digit delivery PIN so I can confirm it. Thank you!`;
}

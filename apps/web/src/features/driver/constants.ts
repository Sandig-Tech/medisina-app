export const PIN_REQUEST_COOLDOWN_SECONDS = 30;

export function buildPinRequestMessage(driverName: string, orderNumber: string): string {
  return `Hi, this is ${driverName}, your rider for order ${orderNumber}. Please have your 4-digit pickup PIN ready to tell me at handoff. For your security, do not send the PIN in chat. Thank you!`;
}

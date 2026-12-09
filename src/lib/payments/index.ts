import type { PaymentProvider } from "./types";
import { robokassa } from "./robokassa";
export type { PaymentProvider, CreatePaymentArgs, CreatePaymentResult } from "./types";
const providers: Record<string, PaymentProvider> = { robokassa };
export function getProvider(name: string = process.env.PAYMENT_PROVIDER ?? "robokassa"): PaymentProvider {
  const p = providers[name];
  if (!p) throw new Error(`Unknown payment provider: ${name}`);
  return p;
}
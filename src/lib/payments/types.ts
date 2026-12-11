export type CartItem = { productId: string; quantity: number; price: number; name: string };
export type CreatePaymentArgs = { serverId: string | null; userId: string; items: CartItem[]; returnUrl: string; failUrl: string };
export type CreatePaymentResult = { paymentId: string; externalId: string; paymentUrl: string; amount: number; currency: string };
export type WebhookResult = { ok: boolean; paymentId?: string; error?: string };
export interface PaymentProvider {
  name: string;
  createPayment(args: CreatePaymentArgs): Promise<CreatePaymentResult>;
  verifyWebhook(rawBody: string, headers: Record<string, string | null>): Promise<WebhookResult>;
}
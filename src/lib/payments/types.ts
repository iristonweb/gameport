export type CreatePaymentArgs = {
  serverId: string; userId: string; items: Array<{ productId: string; quantity: number; price: number; name: string }>;
  returnUrl: string; failUrl: string;
};
export type CreatePaymentResult = { paymentId: string; externalId: string; paymentUrl: string; amount: number; currency: string };
export type WebhookResult = { ok: boolean; paymentId?: string; error?: string };
export interface PaymentProvider {
  name: string;
  createPayment(args: CreatePaymentArgs): Promise<CreatePaymentResult>;
  verifyWebhook(rawBody: string, headers: Record<string, string | null>): Promise<WebhookResult>;
}
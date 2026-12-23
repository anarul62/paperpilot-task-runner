import { z } from "zod";

export const gatewayDraftSchema = z.object({
  slug: z.string().regex(/^[a-z][a-z0-9-]{1,39}$/, "Use 2–40 lowercase letters, numbers or hyphens"),
  method: z.enum(["bkash", "nagad", "jazzcash", "easypaisa"]),
});

/** An integration brief, not executable payment code or a provider registration. */
export function gatewayIntegrationBrief(slug: string, method: string) {
  const draft = gatewayDraftSchema.parse({ slug, method });
  return `গেটওয়ে ইন্টিগ্রেশন ব্রিফ — ${draft.slug}
Pay Type: ${draft.method}
প্রস্তাবিত নতুন callback: /api/public/pay/${draft.slug}/notify
এই URL এখন নেই: source route যোগ, build ও deploy করতে হবে।

বর্তমান সাইটের ফাইল:
src/lib/deposit-config.ts — allowed providers, channel schema ও method validation
src/components/admin/AdminDepositSettings.tsx — provider selector
src/lib/pk-gateways.server.ts — Pakistan create order / callback
src/lib/lgpay.server.ts — claimOrder / setOrderStatusAdmin
src/routes/api/public/pkpay/$provider.ts — বর্তমান Pakistan route

কোম্পানির official documentation থেকে লিখুন:
create URL, request format, merchant authentication, amount unit, currency,
payment URL response field, callback body, signature algorithm/canonicalization,
success status, transaction ID, callback acknowledgment, status-query API.
কোনো API key বা secret এই brief-এ দেবেন না; server secrets-এ রাখুন।

প্রয়োজনীয় কাজ:
1. নতুন provider server adapter, protected admin configuration ও pay-type allowlist যোগ করুন।
2. server-validated member identity ও channel অনুযায়ী pending order তৈরি করুন।
3. callback-এ signature ও provider/order association যাচাই করুন; amount ও currency মেলান।
4. database transaction-এ order lock, unique credit ledger, wallet increment ও paid/credited একসঙ্গে commit করুন।
5. admin approval একই settlement ব্যবহার করবে; একই order দ্বিতীয়বার credit নয়।
6. callback না এলে pending থাকবে; admin payment প্রমাণ যাচাই করে approve করবে।
7. return URL বা browser success দিয়ে credit নয়।
8. invalid signature, amount mismatch, unknown order, duplicate callback,
   simultaneous callback/admin approval, two orders for one wallet ও rollback পরীক্ষা করুন।
9. sandbox যাচাইয়ের আগে live-money gate চালু করবেন না।

cPanel: নতুন server code যোগ করলে source থেকে Node-target build করে নতুন output deploy/restart করতে হবে।
বর্তমান Cloud database নিজে থেকে cPanel MySQL-এ বদলায় না; আলাদা migration ও transaction implementation দরকার।
Admin-এ raw code paste করে execute/push করা সমর্থিত নয়।`;
}

export const GATEWAY_ADAPTER_TEMPLATE = `// Developer starter only — NOT a working gateway.
// Keep this in a server-only module. Never eval code saved by an admin.
export interface VerifiedPayment {
  provider: string;
  orderSn: string;
  transactionId: string;
  amountMinor: number;
  currency: string;
}

export async function verifyCallback(
  _rawBody: string, _headers: Headers,
): Promise<VerifiedPayment> {
  // Implement EXACT official provider signature and successful-status rules.
  // Then verify order/provider/amount/currency against server-stored order.
  throw new Error("Provider documentation and verification required");
}

export async function settleVerifiedPayment(_payment: VerifiedPayment) {
  // Implement ONE database transaction shared with admin approval:
  // lock order + wallet; reject mismatches; insert unique order credit ledger;
  // increment wallet; mark paid/credited; commit together or rollback together.
  // Do NOT replace this with a browser balance update or read-then-write balance.
  throw new Error("Atomic settlement implementation required");
}`;

export const EXISTING_CALLBACK_EXAMPLES = `// EXISTING routes — not universal new-provider endpoints.
// Example 1: StarPago
// POST /api/public/pkpay/starpago
// src/lib/pk-gateways.server.ts: starpagoSign + handlePkWebhook
// Current code: SHA-256 sorted non-empty fields, flattened extra, &key=secret.
// Current success statuses: orderStatus 2 or 3; merOrderNo/orderNo.
// Compare with current official merchant documentation before live activation.

// Example 2: KaroPay
// POST /api/public/pkpay/karopay
// src/lib/pk-gateways.server.ts: karopaySign + handlePkWebhook
// Current code: MD5 sorted non-empty fields + key=MD5(signKey).
// Current success status: status === "01"; merchantOrderId/orderId.
// These formats are NOT valid for arbitrary providers.

// Both routes are currently behind providerVerificationReady() === false.
// BoomPay unsigned callbacks only flag a pending order for admin review.
// Current markPkOrderPaid / claimOrder use separate order and wallet writes.
// credited=false is a duplicate-order guard, NOT a complete database transaction.
// Before live use: fix rollback, concurrent wallet updates, amount/currency
// validation and provider/order association with atomic settlement.`;
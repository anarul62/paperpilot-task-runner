/** Telegram finance-bot message formatting (pure, shared by server code and tests). */

export type BotKind = "deposit" | "withdrawal";
export type BotEvent = "pending" | "success" | "failed";

export type BotMessageInput = {
  kind: BotKind;
  event: BotEvent;
  amount: number;
  uid: string;
  orderSn: string;
  withdrawType?: string;
  createdAt: string;
};

const LINE = "----------------------------------";

export function formatBotAmount(amount: number) {
  const n = Number.isFinite(amount) ? amount : 0;
  return `৳${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "21-10-2026 20:50:07" in Bangladesh time. */
export function formatBotDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("day")}-${get("month")}-${get("year")} ${hour}:${get("minute")}:${get("second")}`;
}

/** Maps a stored row status to a bot event, or null when no message applies. */
export function botEventOf(kind: BotKind, status: string): BotEvent | null {
  const s = (status || "").toLowerCase();
  if (s === "pending") return "pending";
  if (s === "paid" || s === "success") return "success";
  if (s === "failed" || s === "rejected") return kind === "withdrawal" ? "failed" : null;
  return null;
}

export function formatBotMessage(m: BotMessageInput) {
  const head =
    m.kind === "deposit"
      ? m.event === "success"
        ? "✅ Deposit Successfully Completed"
        : m.event === "pending"
          ? "🟡 New Deposit is on pending"
          : "❌ Deposit Rejected"
      : m.event === "success"
        ? "✅ Withdrawal Successfully Completed"
        : m.event === "pending"
          ? "🟡 New Withdrawal is on pending"
          : "❌ Withdrawal Rejected";
  const status =
    m.event === "pending"
      ? "⏳ Pending"
      : m.event === "failed"
        ? "❌ Rejected"
        : m.kind === "deposit"
          ? "✅ Successfully deposited"
          : "✅ Successfully Withdrawn";

  const lines = [head, `💰 Amount: ${formatBotAmount(m.amount)}`, `👤 UserId: ${m.uid || "—"}`];
  if (m.kind === "withdrawal") lines.push(`💳 Withdraw Type: ${m.withdrawType || "—"}`);
  lines.push(`📄 Order No: ${m.orderSn}`, `📅 Date & Time: ${formatBotDate(m.createdAt)}`, LINE, `Status: ${status}`);
  return lines.join("\n");
}

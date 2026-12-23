import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { rewardFilterSchema } from "@/lib/rewards";

const exportInputSchema = z.object({
  credential: z.string().max(300),
  filters: rewardFilterSchema,
});

const encoder = new TextEncoder();
const CSV_HEADER = "Transaction ID,User ID,Username,Reward Type,Before Balance,Reward Amount,After Balance,Status,Claim Date\r\n";

export const Route = createFileRoute("/api/admin/rewards/export")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { panelSessionIdentity } = await import("@/lib/admin-access.server");
        const { isSameOriginRequest } = await import("@/lib/admin-session.server");
        if (!isSameOriginRequest()) return new Response("Unauthorized", { status: 401 });
        const parsed = exportInputSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Invalid export filters", { status: 400 });
        const identity = panelSessionIdentity({ credential: parsed.data.credential });
        if (identity === null) return new Response("Unauthorized", { status: 401 });
        if (identity) {
          const { assertRewardPermission } = await import("@/lib/reward-admin.server");
          await assertRewardPermission(identity);
        }
        const filters = { ...parsed.data.filters, page: 1, size: 200 };
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            try {
              const { loadRewardAdminData, rewardCsvRow } = await import("@/lib/reward-admin.server");
              controller.enqueue(encoder.encode(`\uFEFF${CSV_HEADER}`));
              let page = 1;
              for (;;) {
                const report = await loadRewardAdminData({ ...filters, page });
                for (const row of report.rows) {
                  controller.enqueue(encoder.encode(rewardCsvRow([
                    row.transaction_id,
                    row.user_uid,
                    row.username,
                    row.reward_type,
                    row.before_balance.toFixed(2),
                    row.reward_amount.toFixed(2),
                    row.after_balance.toFixed(2),
                    row.status,
                    row.created_at,
                  ])));
                }
                if (report.rows.length < 200) break;
                page += 1;
              }
              controller.close();
            } catch (error) {
              controller.error(error);
            }
          },
        });
        return new Response(stream, {
          headers: {
            "content-type": "text/csv;charset=utf-8",
            "content-disposition": 'attachment; filename="reward-transactions.csv"',
            "cache-control": "private, no-store",
          },
        });
      },
    },
  },
});

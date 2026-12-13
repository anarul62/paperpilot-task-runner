import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { SendMoneyView } from "@/components/SendMoneyView";

export const Route = createFileRoute("/send-money")({
  component: SendMoneyPage,
  validateSearch: (search: Record<string, unknown>) => ({
    method: (search["method"] === "nagad" ? "nagad" : "bkash"),
    amount: Number(search["amount"] ?? 500) || 500,
    charge: search["charge"] === 1 || search["charge"] === "1" ? 1 : undefined,
  }),

  head: () => ({
    meta: [
      { title: "Send Money Deposit — raxclub1.world Cashier" },
      {
        name: "description",
        content:
          "raxclub1.world সেন্ড মানি ডিপোজিট — bKash অথবা Nagad নাম্বারে সেন্ড মানি করে ট্রানজেকশন আইডি দিয়ে নিশ্চিত করুন।",
      },
      { property: "og:title", content: "Send Money Deposit — raxclub1.world Cashier" },
      {
        property: "og:description",
        content: "bKash/Nagad সেন্ড মানি করে ট্রানজেকশন আইডি জমা দিন।",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function SendMoneyPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();

  return (
    <SendMoneyView
      method={search.method === "nagad" ? "nagad" : "bkash"}
      amount={search.amount || 500}
      charge={search.charge === 1}
      onBack={() => navigate({ to: "/deposit" })}
      onDone={(target) => navigate({ to: target })}
    />
  );
}

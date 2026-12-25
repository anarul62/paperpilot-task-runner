import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { VipBenefits } from "@/components/home/VipBenefits";
export const Route = createFileRoute("/vip")({
  head: () => ({ meta: [{ title: "VIP Levels & Benefits" }, { name: "description", content: "View your VIP level and verified upgrade progress." }, { property: "og:title", content: "VIP Levels & Benefits" }, { property: "og:description", content: "View your VIP level and verified upgrade progress." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: VipPage,
});
function VipPage() {
  return <main className="neon-page min-h-screen text-foreground"><header className="neon-header flex items-center justify-between p-4"><Link to="/account" aria-label="Back to account"><ChevronLeft /></Link><h1 className="font-bold">VIP Benefits</h1><span className="w-6" /></header><VipBenefits /></main>;
}

import { loadPageSeo } from "@/lib/seo-loader";
import { seoHead } from "@/lib/seo";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Check } from "lucide-react";
import { SupportButton } from "@/components/SupportButton";
import { toast } from "@/lib/i18n/toast";
import {
  addDeposit,
  adjustBalance,
  generateOrderNumber,
  getPhone,
  getUid,
  isDemoAccount,
} from "@/lib/user-data";
import { createPayOrder, getGatewayStatus } from "@/lib/lgpay.functions";
import { getManualDepositBlocked } from "@/lib/accounts.functions";
import { getUsdtPublic } from "@/lib/usdt.functions";
import { UsdtPayView, type PayNetwork } from "@/components/UsdtPayView";
import { createPkPayOrder } from "@/lib/pk-gateways.functions";
import { getPaymentTypesPublic } from "@/lib/payment-types.functions";
import { getDepositConfig } from "@/lib/deposit-config.functions";
import { DepositPromotion } from "@/components/DepositPromotion";
import usdtLogo from "@/assets/deposit-usdt.png.asset.json";
import { parseDepositConfig, type DepositMethod } from "@/lib/deposit-config";
const EXTRA = ["usdt", "bep20", "jazzcash", "easypaisa"];
import { SendMoneyView, type MethodKey } from "@/components/SendMoneyView";
import bkashLogo from "@/assets/deposit-bkash.png.asset.json";
import nagadLogo from "@/assets/deposit-nagad.png.asset.json";
import smBkash from "@/assets/deposit-send-bkash.png.asset.json";
import smNagad from "@/assets/deposit-send-nagad.png.asset.json";
import bkashSteps from "@/assets/v81-restored-bkash-steps.jpg.asset.json";
import nagadSteps from "@/assets/v81-restored-nagad-steps-guide.png.asset.json";


export const Route = createFileRoute("/deposit")({
  component: DepositPage,
  loader: () => loadPageSeo("/deposit"),
  head: ({ loaderData }) => seoHead("/deposit", loaderData),
});

const methods = [
  { id: "nagad", label: "NAGAD", logo: nagadLogo.url, manual: false },
  { id: "bkash", label: "Bkash", logo: bkashLogo.url, manual: false },
  { id: "sm-nagad", label: "Send Money Nagad", logo: smNagad.url, manual: true },
  { id: "sm-bkash", label: "Send Money Bkash", logo: smBkash.url, manual: true },
  { id: "usdt", label: "USDT—TRC20", logo: usdtLogo.url, manual: false },
  { id: "bep20", label: "USDT—BEP20", logo: usdtLogo.url, manual: false },
  { id: "jazzcash", label: "JazzCash", logo: "https://ossimg.yaywinpay.com/YAYWIN/payNameIcon/payNameIcon_20250901230417jrcm.png", manual: false },
  { id: "easypaisa", label: "Easypaisa", logo: "https://ossimg.yaywinpay.com/YAYWIN/payNameIcon/payNameIcon_202509012304262tyr.png", manual: false },
];


function SectionDot({ tone }: { tone: "red" | "teal" }) {
  return (
    <span
      className={`inline-block h-2.5 w-2.5 rounded-full ${
        tone === "red" ? "bg-dep-red" : "bg-dep-teal"
      }`}
    />
  );
}

function CornerCheck() {
  return (
    <span className="absolute bottom-0 right-0 grid h-4 w-4 place-items-end justify-end overflow-hidden rounded-br-xl bg-dep-red pb-px pr-px [clip-path:polygon(100%_0,100%_100%,0_100%)]">
      <Check className="h-2.5 w-2.5 text-dep-card" strokeWidth={3} />
    </span>
  );
}


const PROVIDER_NAMES: Record<string, string> = {
  astropay: "AstroPay",
  lgpay: "LG Pay",
  gopay: "GoPay",
  boompay: "BoomPay",
  starpago: "StarPago",
  karopay: "KaroPay",
};
const gatewayTypeLabel = (provider: string | undefined, wallet: string) =>
  provider && PROVIDER_NAMES[provider] ? `${PROVIDER_NAMES[provider]}-${wallet}` : wallet;

function DepositPage() {
  const navigate = useNavigate();
  const [method, setMethod] = useState("");
  const [channel, setChannel] = useState(0);
  const [participate, setParticipate] = useState(false);
  const [depositConfig, setDepositConfig] = useState(() => parseDepositConfig({}));
  const activeConfig = depositConfig[parseMigrationValue0((method || "bkash"))];
  const channels = activeConfig.channels.filter(c => c.enabled);
  const amounts = activeConfig.amounts;
  const selectedChannel = channels[channel] ?? channels[0];
  useEffect(() => { getDepositConfig().then(setDepositConfig).catch(() => toast.error("সেটিংস লোড হয়নি")); }, []);
  useEffect(() => { setChannel(0); setParticipate(false); }, [method]);
  const [amount, setAmount] = useState(500);
  const [input, setInput] = useState("500");
  const [gatewayOn, setGatewayOn] = useState(false);
  const [manualOn, setManualOn] = useState(false);
  const [normalOn, setNormalOn] = useState(true);
  const [manualMethods, setManualMethods] = useState({ bkash: false, nagad: false });
  const [order, setOrder] = useState<Record<string, number>>({
    nagad: 1,
    bkash: 2,
    "sm-nagad": 3,
    "sm-bkash": 4,
  });
  const [manualBlocked, setManualBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmUrl, setConfirmUrl] = useState<string | null>(null);
  const [sendMoney, setSendMoney] = useState<{ method: MethodKey; amount: number } | null>(null);


  const off = { enabled: false, address: "", gateway: false };
  const [usdtCfg, setUsdtCfg] = useState({ enabled: false, rate: 125, bonus: 6.8, address: "", bep20: off, jazzcash: off, easypaisa: off });
  const [usdtPay, setUsdtPay] = useState<{ network: PayNetwork; usdt: string; address: string; orderNo: string; amount: number } | null>(null);
  useEffect(() => { getUsdtPublic().then(setUsdtCfg).catch(() => {}); }, []);
  const [ptypes, setPtypes] = useState<Awaited<ReturnType<typeof getPaymentTypesPublic>>>([]);
  useEffect(() => { getPaymentTypesPublic().then(setPtypes).catch(() => {}); }, []);
  const ptype = (id: string) => ptypes.find((t) => t.code === id);
  const typeOk = (id: string) => ptype(id)?.active ?? true;
  const sortOf = (id: string) => ptype(id)?.sort ?? order[id] ?? 99;
  useEffect(() => {
    const typeOk = (id: string) => ptypes.find((t) => t.code === id)?.active ?? true;
    const sortOf = (id: string) => ptypes.find((t) => t.code === id)?.sort ?? order[id] ?? 99;
    if (!method || !ptypes.length || typeOk(method)) return;
    const next = [...methods].toSorted((a, b) => sortOf(a.id) - sortOf(b.id)).find((m) => typeOk(m.id) && !EXTRA.includes(m.id));
    if (next) setMethod(next.id);
  }, [ptypes, method, order]);
  const didSetDefault = useRef(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [s, block] = await Promise.all([
          getGatewayStatus(),
          getManualDepositBlocked({ data: { phone: getPhone() } }),
        ]);
        setGatewayOn(s.enabled);
        setManualOn(s.manualEnabled);
        setNormalOn(s.normalEnabled);
        setManualMethods(s.manualMethods);
        setManualBlocked(block.blocked);
        if (s.methodOrder) setOrder(s.methodOrder);

        if (!didSetDefault.current) {
          const order: Record<string, number> = s.methodOrder || {
            nagad: 1,
            bkash: 2,
            "sm-nagad": 3,
            "sm-bkash": 4,
          };
          const visible = [...methods]
            .toSorted((a, b) => (order[a.id] ?? 99) - (order[b.id] ?? 99))
            .filter((m) => !EXTRA.includes(m.id))
            .filter((m) =>
              m.manual
                ? !block.blocked &&
                  s.manualEnabled &&
                  (m.id === "sm-nagad" ? s.manualMethods.nagad : s.manualMethods.bkash)
                : s.normalEnabled,
            );
          setMethod(visible[0]?.id || "sm-nagad");
          didSetDefault.current = true;
        }
      } catch {
        // ignore
      }
    };
    load().catch(() => undefined);
    const id = setInterval(() => { load().catch(() => undefined); }, 3000);
    const onFocus = () => { load().catch(() => undefined); };
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const visibleMethods = [...methods]
              .map((m) => ({ ...m, label: ptype(m.id)?.name || m.label, logo: m.id === "usdt" || m.id === "bep20" ? usdtLogo.url : ptype(m.id)?.icon_url || m.logo }))
              .toSorted((a, b) => sortOf(a.id) - sortOf(b.id))
              .filter((m) => typeOk(m.id))
              .filter((m) => {
                // Payment Types List "Active" is the master switch for showing a method.
                if (ptype(m.id)) return m.manual ? !manualBlocked : true;
                return m.id === "usdt" ? usdtCfg.enabled : m.id === "bep20" || m.id === "jazzcash" || m.id === "easypaisa" ? usdtCfg[m.id].enabled : m.manual
                  ? !manualBlocked &&
                    manualOn &&
                    (m.id === "sm-nagad" ? manualMethods.nagad : manualMethods.bkash)
                  : normalOn;
              });

  // Send Money screens render inline on /deposit — no separate URL is created.
  if (usdtPay) {
    return <UsdtPayView {...usdtPay} onClose={() => setUsdtPay(null)} onDone={() => { setUsdtPay(null); navigate({ to: "/deposit-record" }).catch(() => undefined); }} />;
  }

  if (sendMoney) {
    return (
      <SendMoneyView
        method={sendMoney.method}
        amount={sendMoney.amount}
        onBack={() => setSendMoney(null)}
        onDone={(target) => {
          setSendMoney(null);
          navigate({ to: target }).catch(() => undefined);
        }}
      />
    );
  }

  return (

    <div className="deposit-reference bg-dep-bg pb-3 text-dep-text">
      <header className="deposit-reference-header sticky top-0 z-20 flex items-center gap-2 px-3 py-3">
        <button
          type="button"
          onClick={() => navigate({ to: "/home" })}
          aria-label="ব্যাক"
          className="grid h-9 w-9 place-items-center rounded-full bg-dep-bg"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-lg font-bold">জমা দিন</h1>
      </header>

      <div className="mx-auto w-full max-w-md px-3">
        <div className="deposit-reference-categories" role="group" aria-label="ডিপোজিট বিভাগ">
          <button type="button" aria-pressed={method !== "usdt" && method !== "bep20"} onClick={() => { const next = visibleMethods.find(m => m.id !== "usdt" && m.id !== "bep20"); if (next) setMethod(next.id); }} className={method !== "usdt" && method !== "bep20" ? "selected" : ""}>E-Pay</button>
          <button type="button" aria-pressed={method === "usdt" || method === "bep20"} onClick={() => { const next = visibleMethods.find(m => m.id === "usdt" || m.id === "bep20"); if (next) setMethod(next.id); else toast.info("ক্রিপ্টো পদ্ধতি চালু নেই"); }} className={method === "usdt" || method === "bep20" ? "selected" : ""}>ক্রিপ্টো</button>
        </div>
        <section className="deposit-reference-section">
          <div className="mb-2 flex items-center gap-1.5">
            <SectionDot tone="red" />
            <h2 className="text-[15px] font-bold">আমানতের মোড</h2>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {visibleMethods.filter(m => (m.id === "usdt" || m.id === "bep20") === (method === "usdt" || method === "bep20"))
              .map((m) => {
              const on = method === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={`deposit-reference-method relative flex min-h-[72px] items-center justify-center gap-2 overflow-hidden rounded-xl border bg-dep-card ${
                    on ? "border-dep-red bg-dep-red-soft" : "border-dep-border"
                  }`}
                >
                  <img src={m.logo} alt={`${m.label} payment method`} width="48" height="48" className="h-12 w-12 shrink-0 object-contain" />
                  <span
                    className={`min-w-0 text-left text-[12px] font-medium leading-4 ${on ? "text-dep-red" : "text-dep-text"}`}
                  >
                    {m.label}
                    {(m.id === "usdt" || m.id === "bep20") && <span className="block">+{usdtCfg.bonus}%</span>}
                  </span>
                  {on && <CornerCheck />}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[12px] font-medium leading-5 text-dep-red">
            আপনাকে trxid পূরণ করতে হবে। আপনি যদি রিচার্জটি পূরণ না করেন তবে
            রিচার্জটি জমা হবে না
          </p>
        </section>

        {method === "usdt" || method === "bep20" ? (
          <section className="deposit-reference-section">
            <p className="text-[13.5px] leading-6">🚨🚨🚨এই চ্যানেলে【{method === "bep20" ? "USDT_BEP20" : "USDT_TRC20"}】ট্রান্সফার আবশ্যক; অন্যথায়, লেনদেনটি সম্পন্ন করা যাবে না।🚨🚨🚨</p>
            <p className="mt-2 text-[13.5px] leading-6">🚨🚨🚨স্থানান্তরিত অর্থের পরিমাণ অবশ্যই অনুরোধকৃত পরিমাণের সাথে দশমিক স্থানসহ হুবহু মিলতে হবে; প্রতিটি কিউআর কোড বা ইউএসডিটি ঠিকানা শুধুমাত্র একটি স্থানান্তরের জন্য ব্যবহার করা যাবে। অন্যথায়, স্থানান্তরটি সম্পন্ন হবে না এবং এর ফলে সৃষ্ট যেকোনো ক্ষতির জন্য আপনি সম্পূর্ণরূপে দায়ী থাকবেন।🚨🚨🚨</p>
            <p className="mt-2 text-[13px] font-bold text-dep-red">১ USDT = ৳{usdtCfg.rate} · {Number(input) > 0 ? `${(Number(input) / usdtCfg.rate).toFixed(2)} USDT` : ""}</p>
          </section>
        ) : null}

        {method === "sm-bkash" || method === "sm-nagad" ? (
          <>
            <div className="h-1.5 bg-dep-bg" />
            <section className="deposit-reference-section">
              <img
                src={method === "sm-bkash" ? bkashSteps.url : nagadSteps.url}
                alt={
                  method === "sm-bkash"
                    ? "বিকাশ সেন্ড মানি ডিপোজিট করার ধাপসমূহ"
                    : "নগদ সেন্ড মানি ডিপোজিট করার ধাপসমূহ"
                }
                loading="lazy"
                className="w-full rounded-xl"
              />
            </section>
          </>
        ) : null}

        <div className="h-1.5 bg-dep-bg" />

        <section className="deposit-reference-section">
          <div className="mb-2 flex items-center gap-1.5">
            <SectionDot tone="teal" />
            <h2 className="text-[15px] font-bold">পেমেন্ট চ্যানেল</h2>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {channels.map((c, i) => {
              const on = channel === i;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setChannel(i)}
                  className={`rounded-xl border py-2.5 text-[12.5px] ${
                    on
                      ? "border-dep-red font-bold text-dep-red"
                      : "border-dep-border text-dep-text"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>

          <div className="mb-2 mt-4 flex items-center gap-1.5">
            <SectionDot tone="red" />
            <h2 className="text-[15px] font-bold">জমা পরিমাণ</h2>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {amounts.map((a) => {
              const on = amount === a;
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => {
                    setAmount(a);
                    setInput(String(a));
                  }}
                  className={`relative overflow-hidden rounded-lg border py-2 text-[12.5px] ${
                    on
                      ? "border-dep-red font-bold text-dep-red"
                      : "border-dep-border text-dep-text"
                  }`}
                >
                  {a.toLocaleString("en-US")}
                  {on && <CornerCheck />}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-2 rounded-xl border border-dep-border px-3 py-2.5">
            <span className="text-[15px] text-dep-muted">৳</span>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              aria-label="ডিপোজিট পরিমাণ"
              className="w-full bg-transparent text-[15px] outline-none placeholder:text-dep-muted"
              placeholder="পরিমাণ লিখুন"
            />
          </div>
        </section>

        <div className="h-1.5 bg-dep-bg" />

        <DepositPromotion bonus={activeConfig.bonus} amount={Number(input) || 0} participate={participate && activeConfig.bonus.enabled} onParticipate={setParticipate} />

        <div className="mt-2 border-t border-dep-border px-3 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              const raw = Number(input);
              if (!raw) {
                toast.error("সঠিক পরিমাণ লিখুন");
                return;
              }
              // Minimum deposit 500 (enforced silently, no visible notice)
              const value = raw < 500 ? 500 : raw;
              if (value !== raw) setInput(String(value));
              const lim = ptype(method);
              if (lim && lim.min_price > 0 && value < lim.min_price) { toast.error(`সর্বনিম্ন ৳${lim.min_price}`); return; }
              if (lim && lim.max_price > 0 && value > lim.max_price) { toast.error(`সর্বোচ্চ ৳${lim.max_price}`); return; }
              const demo = isDemoAccount();

              if (method === "sm-nagad" || method === "sm-bkash") {
                setSendMoney({
                  method: method === "sm-nagad" ? "nagad" : "bkash",
                  amount: value,
                });
                window.scrollTo({ top: 0 });
                return;
              }


              if (method === "usdt") {
                if (!usdtCfg.address) { toast.error("USDT অ্যাড্রেস নেই"); return; }
                const orderNo = generateOrderNumber("US");
                const usdt = (value / usdtCfg.rate).toFixed(2);
                setUsdtPay({ network: "TRC20", usdt, address: usdtCfg.address, orderNo, amount: value });
                window.scrollTo({ top: 0 });
                return;
              }
              if (method === "bep20" || method === "jazzcash" || method === "easypaisa") {
                const c = usdtCfg[method];
                if (method !== "bep20" && (c.gateway || (selectedChannel && selectedChannel.provider !== "default"))) {
                  setBusy(true);
                  try {
                    const res = await createPkPayOrder({ data: { method, amount: value, phone: getPhone() ?? "", uid: getUid() ?? "", channelId: selectedChannel?.id } });
                    if (res.error || !res.payUrl) { toast.error(res.error || "পেমেন্ট শুরু করা যায়নি"); return; }
                    window.location.href = res.payUrl;
                  } catch { toast.error("পেমেন্ট শুরু করা যায়নি — অন্য চ্যানেল বেছে নিন"); } finally { setBusy(false); }
                  return;
                }
                if (!c.address) { toast.error("অ্যাড্রেস/নম্বর নেই"); return; }
                const crypto = method === "bep20";
                setUsdtPay({
                  network: crypto ? "BEP20" : method === "jazzcash" ? "JazzCash" : "Easypaisa",
                  usdt: crypto ? (value / usdtCfg.rate).toFixed(2) : String(value),
                  address: c.address,
                  orderNo: generateOrderNumber(crypto ? "UB" : method === "jazzcash" ? "JZ" : "EP"),
                  amount: value,
                });
                window.scrollTo({ top: 0 });
                return;
              }

              if (gatewayOn && !demo) {
                setBusy(true);
                try {
                  const res = await createPayOrder({
                    data: {
                      amount: value,
                      phone: getPhone(),
                      method: method === "nagad" ? "nagad" : "bkash",
                      channelId: selectedChannel?.id,
                    },
                  });
                  if (res.error || !res.payUrl) {
                    toast.error(res.error || "পেমেন্ট শুরু করা যায়নি");
                    return;
                  }
                  addDeposit({
                    channel: `${method === "nagad" ? "NAGAD" : "Bkash"} · ${selectedChannel?.label ?? ""}`,
                    amount: value,
                    status: "pending",
                    type: gatewayTypeLabel(selectedChannel?.provider, method === "nagad" ? "Nagad" : "Bkash"),
                    order: res.orderSn,
                  });

                  setConfirmUrl(res.payUrl);
                  return;
                } catch (err) {
                  toast.error(
                    err instanceof Error ? err.message : "পেমেন্ট শুরু করা যায়নি",
                  );
                  return;
                } finally {
                  setBusy(false);
                }
              }

              addDeposit({
                channel: `${method === "nagad" ? "NAGAD" : "Bkash"} · ${selectedChannel?.label ?? ""}`,
                amount: value,
                status: demo ? "success" : "pending",
                type: gatewayTypeLabel(selectedChannel?.provider, method === "nagad" ? "Nagad" : "Bkash"),
                order: generateOrderNumber("RC"),
              });

              if (demo) {
                adjustBalance(value);
                toast.success("ডিপোজিট সম্পন্ন হয়েছে");
              } else {
                toast.success("ডিপোজিট রিকোয়েস্ট জমা হয়েছে");
              }
              navigate({ to: "/deposit-record" }).catch(() => undefined);
            }}
            className="deposit-reference-action disabled:opacity-60"
          >
            {busy ? "অপেক্ষা করুন..." : "ডিপোজিট নিশ্চিত করুন"}
          </button>
        </div>
      </div>

      {confirmUrl ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 px-10"
          role="button" tabIndex={0} aria-label="Close dialog" onClick={(event) => { if (event.target === event.currentTarget) { setConfirmUrl(null); } }} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { setConfirmUrl(null); } }}
        >
          <div
            className="w-full max-w-[16rem] rounded-lg bg-white px-4 py-4 text-left shadow-2xl"

          >
            <h2 className="text-[17px] font-semibold text-[#202124]">Confirmation</h2>
            <p className="mt-1.5 text-[13px] leading-5 text-[#3c4043]">
              Success! please go to the deposit page
            </p>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  const url = confirmUrl;
                  setConfirmUrl(null);
                  window.location.href = url;
                }}
                className="px-2 py-1 text-[14px] font-medium uppercase text-[#1a73e8] active:opacity-70"
              >
                GO
              </button>
            </div>

          </div>
        </div>
      ) : null}

      <SupportButton />



    </div>
  );
}


function parseMigrationValue0(input: unknown): DepositMethod {
  
  if (!migrationScoped42(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped42(value: unknown): value is DepositMethod { return (value === "usdt" || value === "nagad" || value === "bkash" || value === "sm-bkash" || value === "sm-nagad" || value === "jazzcash" || value === "easypaisa" || value === "bep20"); }

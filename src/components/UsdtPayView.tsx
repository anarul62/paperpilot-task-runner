import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "@/lib/i18n/toast";
import { useBranding } from "@/lib/branding";
import { addDeposit, getPhone, getUid } from "@/lib/user-data";
import { submitUsdtDeposit } from "@/lib/usdt.functions";

export type PayNetwork = "TRC20" | "BEP20" | "JazzCash" | "Easypaisa";
type Props = { network?: PayNetwork; usdt: string; address: string; orderNo: string; amount: number; onClose: () => void; onDone: () => void };

const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast.success("Copied"));

export function UsdtPayView({ network = "TRC20", usdt, address, orderNo, amount, onClose, onDone }: Props) {
  const brand = useBranding();
  const isCrypto = network === "TRC20" || network === "BEP20";
  const type = (isCrypto ? `USDT-${network}` : network);
  const unit = isCrypto ? "USDT" : "PKR";
  const [trx, setTrx] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const id = trx.trim();
    if (id.length < 6) { toast.error("সঠিক TrxID / Order ID দিন"); return; }
    setBusy(true);
    try {
      await submitUsdtDeposit({ data: { orderSn: orderNo, amount, phone: getPhone() ?? "", trxId: id, wallet: address, clientUid: getUid() ?? "", type } });
      addDeposit({ channel: type, amount, status: "pending", type, order: orderNo, trxId: id, wallet: address });
      toast.success("জমা হয়েছে, যাচাইয়ের পর ব্যালেন্স যোগ হবে");
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "জমা ব্যর্থ হয়েছে");
    } finally { setBusy(false); }
  };
  const [left, setLeft] = useState(3600);
  useEffect(() => {
    const id = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-usdt-bg text-usdt-text">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-usdt-bg px-5 py-3 shadow-md">
        <img src={brand.logo} alt={brand.siteName} className="h-11 object-contain" />
        <div className="flex items-center gap-2">
          <button onClick={onClose} className="rounded-full bg-usdt-dark px-5 py-2 text-[13px] font-bold">বাতিল করুন</button>
          <button onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full bg-usdt-dark">
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-md px-3 pb-10">
        <section className="mt-2 rounded bg-usdt-card px-4 py-6 text-center">
          <p className="text-[15px] text-usdt-muted">{isCrypto ? "Scan to Pay (USDT)" : `Send Money (${network})`}</p>
          <div className="mt-3 flex items-center justify-center gap-4">
            <span className="text-[40px] font-light leading-none text-usdt-gold">{usdt}</span>
            <button onClick={() => copy(usdt)} className="rounded bg-usdt-btn px-4 py-1.5 text-[13px] tracking-widest text-usdt-muted">COPY</button>
          </div>
          <p className="mt-4 text-[13px] leading-5 text-usdt-muted">
            You need to transfer exactly the same as this amount. Otherwise your account might not be credited in time. If your transfer amount will be deducted the handling fee, please add this fee when transfer.
          </p>
          <span className="mt-4 inline-block rounded-full bg-usdt-gold px-8 py-1.5 text-[15px] text-usdt-dark">{network}</span>
          {isCrypto && (<div className="mx-auto mt-4 w-fit rounded-2xl bg-background p-4">
            <QRCodeSVG value={address} size={180} />
          </div>)}
          <p className={`mt-4 break-all text-usdt-muted ${isCrypto ? "text-[13px]" : "text-[22px] font-bold text-usdt-text"}`}>{address}</p>
          <button onClick={() => copy(address)} className="mt-2 rounded bg-usdt-btn px-6 py-1.5 text-[13px] tracking-widest text-usdt-muted">COPY</button>
        </section>

        <dl className="mt-1 space-y-1.5 border-b border-usdt-btn pb-4 text-[14px]">
          <div className="flex justify-between"><dt className="text-usdt-muted">Expiration:</dt><dd className="text-usdt-gold">{Math.floor(left / 60)} minutes {left % 60} seconds left</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-usdt-muted">Order No:</dt><dd className="break-all text-usdt-gold">{orderNo}</dd></div>
          <div className="flex justify-between"><dt className="text-usdt-muted">Amount:</dt><dd className="text-usdt-gold">{usdt} {unit}</dd></div>
        </dl>

        <section className="mt-4 rounded bg-usdt-card p-4">
          <label htmlFor="usdt-trx" className="text-[14px] text-usdt-muted">ট্রান্সফারের পর TxID / Order ID দিন</label>
          <input id="usdt-trx" value={trx} onChange={(e) => setTrx(e.target.value)} maxLength={128} placeholder="TxID / Order ID" className="mt-2 w-full rounded border border-usdt-btn bg-usdt-bg px-3 py-2.5 text-[14px] text-usdt-text outline-none placeholder:text-usdt-muted focus:border-usdt-gold" />
          <button onClick={() => void submit()} disabled={busy} className="mt-3 w-full rounded bg-usdt-gold py-2.5 text-[15px] font-bold text-usdt-dark active:scale-[0.98] disabled:opacity-60">{busy ? "জমা হচ্ছে..." : "সাবমিট করুন"}</button>
        </section>

        <div className="mt-4 space-y-4 text-[14px] leading-6 text-usdt-muted">
          <p>Attention</p>
          <p>1. Scan the QR code or copy the address to deposit. Please do not deposit any non-USDT tokens to the above address, otherwise your tokens will not be retrieved.</p>
          <p>2. Please ensure that the amount received is <span className="text-usdt-text">{usdt} {unit}</span>, otherwise it may not be credited quickly and automatically.</p>
          <p>3. After you make the transaction, network confirmations are required. Your account will be credited after 1 network confirmation.</p>
          <p>4. If the platform is unable to verify or match the funds due to retaining the old address or modifying the amount, you will be responsible for the loss.</p>
        </div>
      </div>
    </div>
  );
}

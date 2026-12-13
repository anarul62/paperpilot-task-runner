





export function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="mt-3 block">
      <span className="text-[13px] font-bold text-foreground/80">{label}</span>
      <input
        type={/secret|key/i.test(label) ? "password" : "text"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full rounded-xl bg-adm-bg px-3 py-2.5 text-[14px] outline-none"
      />
    </label>
  );
}

export function PoolEditor({
  label,
  random,
  pool,
  onRandom,
  onPool,
}: {
  label: string;
  random: boolean;
  pool: string;
  onRandom: (v: boolean) => void;
  onPool: (v: string) => void;
}) {
  const list = pool.split(",").map((n) => n.trim());
  const slots = Array.from({ length: 5 }, (_, i) => list[i] ?? "");
  const setSlot = (i: number, v: string) => {
    const next = [...slots];
    next[i] = v.replace(/[^\d]/g, "").slice(0, 15);
    onPool(next.map((n) => n.trim()).filter(Boolean).join(","));
  };
  return (
    <div className="mt-4 rounded-xl bg-adm-bg/60 p-3">
      <button
        type="button"
        onClick={() => onRandom(!random)}
        className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-bold ${
          random ? "bg-adm-green text-adm-bg" : "bg-adm-bg text-foreground"
        }`}
      >
        <span>{label}</span>
        <span>{random ? "RANDOM ON" : "RANDOM OFF"}</span>
      </button>
      <div className="mt-2 grid gap-2">
        {slots.map((v, i) => (
          <input
            key={i}
            value={v}
            inputMode="numeric"
            onChange={(e) => setSlot(i, e.target.value)}
            placeholder={`Number ${i + 1} (01XXXXXXXXX)`}
            aria-label={`${label} ${i + 1}`}
            className="w-full rounded-xl bg-adm-bg px-3 py-2.5 text-[14px] outline-none"
          />
        ))}
      </div>
    </div>
  );
}

export const fmtTime = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  
  let h = d.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(h)}:${p(d.getMinutes())} ${ampm}`;
};

export const p = (n: number) => String(n).padStart(2, "0");
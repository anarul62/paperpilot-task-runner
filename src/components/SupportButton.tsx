import { Link } from "@tanstack/react-router";
import supportIcon from "@/assets/v81-restored-em-support.png.asset.json";
import { useLanguage } from "@/lib/i18n/context";

export const SUPPORT_URL = "https://customsupport.lovable.app/e06564c0ff";

export function SupportButton({ bottom = "bottom-24" }: { bottom?: string }) {
  const { t } = useLanguage();
  return (
    <Link
      to="/support"
      aria-label={t("কাস্টমার সাপোর্ট")}
      className={`fixed right-3 ${bottom} z-40 flex flex-row items-center gap-1.5 active:scale-90 transition-transform`}
    >
      <span className="whitespace-nowrap rounded-full border border-home-gold/40 bg-home-surface/95 px-2 py-0.5 text-[10px] font-bold text-home-gold shadow-[0_3px_10px_rgba(0,0,0,0.45)]">
        সাহায্য প্রয়োজন ?
      </span>

      <img
        src={supportIcon.url}
        alt=""
        aria-hidden="true"
        width={816}
        height={816}
        loading="lazy"
        className="h-[54px] w-[54px] animate-float-y object-contain drop-shadow-[0_0_14px_var(--home-neon)]"
      />
    </Link>
  );
}

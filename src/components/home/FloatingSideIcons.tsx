import { useNavigate } from "@tanstack/react-router";
import cardIcon from "@/assets/v81-restored-public-promo-icons-gift-box.webp.asset.json";
import trophyIcon from "@/assets/v81-restored-public-promo-icons-trophy.png.asset.json";

type Item = { label: string; img: string; to: string | null; delay: string };

const items: Item[] = [
  { label: "কার্ড বোনাস", img: cardIcon.url, to: null, delay: "0s" },
  { label: "প্রোমোশন", img: trophyIcon.url, to: "/promotion", delay: "0.4s" },
];

/** Two floating quick-action icons docked at the bottom-right of home. */
export function FloatingSideIcons({ onCardClick }: { onCardClick?: () => void }) {
  const navigate = useNavigate();

  return (
    <div className="fixed bottom-44 right-3 z-40 flex flex-col items-center gap-1.5">
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          aria-label={item.label}
          onClick={() => {
            if (item.to) void navigate({ to: item.to });
            else onCardClick?.();
          }}
          className="animate-float-y active:scale-90"
          style={{ animationDelay: item.delay }}
        >
          <img
            src={item.img}
            alt=""
            aria-hidden="true"
            width={52}
            height={52}
            loading="lazy"
            className="h-[52px] w-[52px] object-contain drop-shadow-[0_5px_12px_rgba(0,0,0,0.55)]"
          />
        </button>
      ))}
    </div>
  );
}

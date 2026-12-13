import { Link } from "@tanstack/react-router";
import { useBranding } from "@/lib/branding";
import telegram from "@/assets/v81-telegram.avif.asset.json";
import facebook from "@/assets/v81-facebook.avif.asset.json";
import whatsapp from "@/assets/v81-whatsapp.avif.asset.json";
import instagram from "@/assets/v81-instagram.avif.asset.json";
import age from "@/assets/v81-age18.avif.asset.json";

const SOCIAL_ART = [
  { name: "Telegram", image: telegram.url },
  { name: "Facebook", image: facebook.url },
  { name: "WhatsApp", image: whatsapp.url },
  { name: "Instagram", image: instagram.url },
];
const FOOTER_GROUPS = [
  { title: "ক্যাসিনো", items: ["দাবি করুন", "ক্যাশব্যাক", "VIP", "প্রচার", "মিশন", "ইভেন্ট"] },
  { title: "গেমস", items: ["সেরা", "স্লট", "মিনি গেমস", "লাইভ", "মাছ ধরা", "খেলাধুলা", "তাস"] },
];

export function SiteFooter() {
  const brand = useBranding();
  return (
    <footer className="mt-6">
      <h2 className="text-sm font-bold text-foreground">আমাদের কন্টাক্ট</h2>
      <div className="mt-2 flex gap-2.5">
        {SOCIAL_ART.map((item) => <img key={item.name} src={item.image} alt={item.name} width={40} height={40} loading="lazy" className="h-10 w-10 rounded-full object-contain" />)}
        <img src={age.url} alt="18+" width={40} height={40} loading="lazy" className="h-10 w-10 object-contain" />
      </div>
      {FOOTER_GROUPS.map((group) => <div key={group.title} className="mt-4"><p className="text-xs text-home-muted">{group.title}</p><div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-foreground">{group.items.map((item) => <span key={item}>{item}</span>)}</div></div>)}
      <div className="mt-4"><p className="text-xs text-home-muted">সমর্থন</p><Link to="/support" className="mt-1.5 inline-block text-xs text-foreground">অনলাইন পরিষেবা ও সাহায্য কেন্দ্র ›</Link></div>
      <div className="my-5 h-px w-full bg-home-blue/20" />
      <h2 className="text-center text-lg font-extrabold text-home-blue">Payment Method</h2>
      <img src={brand.footerPayment} alt="Payment methods shown in the supplied website artwork" width={784} height={110} loading="lazy" className="mt-3 h-auto w-full object-contain" />
      <div className="mt-4 h-px w-full bg-home-blue/20" />
      <h2 className="mt-4 text-center text-lg font-extrabold text-home-blue">Game Provider</h2>
      <img src={brand.footerProvider} alt="Game providers shown in the supplied website artwork" width={1240} height={280} loading="lazy" className="mt-3 h-auto w-full object-contain" />
      <p className="mt-4 text-center text-xs text-home-muted">Live payments and game providers are awaiting setup and verification.</p>
      <p className="mt-4 text-center text-[12px] text-home-muted">
        Copyright © 2025 All Rights Reserved.
      </p>
    </footer>
  );
}

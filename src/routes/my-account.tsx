import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Smartphone, UserCog, X } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import { getCurrentAccount, updateCurrentAccount } from "@/lib/user-data";

export const Route = createFileRoute("/my-account")({
  component: MyAccountPage,
  head: () => ({
    meta: [
      { title: "Edit Profile — raxclub1.world" },
      {
        name: "description",
        content:
          "raxclub1.world Edit Profile — আপনার নিকনেম, প্রোফাইল ছবি ও মোবাইল নাম্বার আপডেট করুন।",
      },
      { property: "og:title", content: "Edit Profile — raxclub1.world" },
      { property: "og:description", content: "প্রোফাইল তথ্য আপডেট করুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

async function toSquareDataUrl(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function MyAccountPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uid, setUid] = useState("");
  const [phone, setPhone] = useState("");
  const [nickname, setNickname] = useState("");
  const [avatar, setAvatar] = useState("");
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    const a = getCurrentAccount();
    if (!a) return;
    setUid(a.uid);
    setPhone(a.phone);
    setNickname(a.nickname === a.phone ? "" : a.nickname);
    setAvatar(a.avatar);
  }, []);

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    setProgress(0);
    const timer = window.setInterval(() => {
      setProgress((p) => (p === null ? p : Math.min(95, p + 7)));
    }, 60);
    try {
      const dataUrl = await toSquareDataUrl(file);
      window.clearInterval(timer);
      if (!dataUrl) throw new Error("decode");
      setProgress(100);
      setAvatar(dataUrl);
      window.setTimeout(() => setProgress(null), 500);
      toast.success("ছবি আপলোড হয়ে গেছে");
    } catch {
      window.clearInterval(timer);
      setProgress(null);
      toast.error("ছবি আপলোড হয়নি");
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentAccount({ nickname: nickname.trim(), avatar });
    toast.success("সেভ হয়েছে");
    navigate({ to: "/account" }).catch(() => undefined);
  };

  return (
    <div className="min-h-screen bg-dep-card pb-24 text-dep-text">
      <header className="flex items-center gap-2 bg-rec-head px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/account" })}
          className="text-rec-gold active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-rec-gold">My Account</h1>
        <span className="w-6" />
      </header>

      <form onSubmit={onSubmit} className="mx-auto w-full max-w-md space-y-3 px-4 pt-4">
        <p className="text-[16px] font-bold">
          Username: <span className="font-semibold">{uid}</span>
        </p>

        <div className="flex flex-col items-center gap-2 pt-1">
          <div className="relative">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="grid h-24 w-24 place-items-center overflow-hidden rounded-full border-2 border-rec-blue/40 bg-[oklch(0.96_0.005_250)] active:scale-95"
            >
              {avatar ? (
                <img src={avatar} alt="প্রোফাইল ছবি" className="h-full w-full object-cover" />
              ) : (
                <span className="text-[12px] font-semibold text-rec-blue">Logo upload</span>
              )}
            </button>
            {avatar ? (
              <button
                type="button"
                aria-label="ছবি মুছুন"
                onClick={() => {
                  setAvatar("");
                  toast.success("ছবি মুছে ফেলা হয়েছে");
                }}
                className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-dep-red text-dep-card active:scale-90"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          {progress !== null ? (
            <div className="w-40">
              <div className="h-1.5 overflow-hidden rounded-full bg-dep-border">
                <div
                  className="h-full rounded-full bg-rec-blue transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-1 text-center text-[12px] text-rec-blue">{progress}%</p>
            </div>
          ) : null}

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void onPick(e.target.files?.[0])}
          />
        </div>

        <label className="flex items-center gap-3 rounded-2xl border-2 border-rec-blue/60 px-4 py-3">
          <UserCog className="h-5 w-5 shrink-0 text-dep-muted" />
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Nickname"
            className="w-full bg-transparent text-[16px] font-semibold outline-none placeholder:text-dep-muted"
          />
        </label>

        <div className="flex items-center gap-3 rounded-2xl bg-[oklch(0.96_0.004_250)] px-4 py-3">
          <Smartphone className="h-5 w-5 shrink-0 text-dep-muted" />
          <span className="text-[16px] font-semibold">{phone}</span>
        </div>

        <div className="pt-2">
          <p className="text-[15px] font-bold text-rec-blue">We care about your privacy</p>
          <p className="text-[14px] text-dep-text/80">
            All user data is encrypted to protect your privacy.
          </p>
        </div>

        <button
          type="submit"
          className="mt-2 w-full rounded-full bg-dep-red py-3 text-[16px] font-bold text-dep-card shadow-[0_8px_20px_-8px_oklch(0.6_0.21_21)] active:scale-95"
        >
          Submit
        </button>
      </form>

      <SupportButton />
      <BottomNav />
    </div>
  );
}

import { RewardThemeScope } from "@/components/WebsiteThemeContext";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { money, type RewardClaim } from "@/lib/rewards";
import winFrame from "@/assets/reward-prize-frame.png.asset.json";

/** Original ZIP prize frame; amounts still come only from a completed server claim. */
export function RewardResultDialog({ claim, open, onClose }: { claim: RewardClaim | null; open: boolean; onClose: () => void }) {
  return (
    <Dialog.Root open={open && Boolean(claim)} onOpenChange={(value) => { if (!value) onClose(); }}>
      <Dialog.Portal><RewardThemeScope>
        <Dialog.Overlay data-reward-overlay="true" className="fixed inset-0 z-[115] bg-black/80 backdrop-blur-sm" />
        <Dialog.Content data-testid="reward-result-dialog" className="fixed left-1/2 top-1/2 z-[120] w-[calc(100%_-_3rem)] max-w-[340px] -translate-x-1/2 -translate-y-1/2 text-center outline-none">
          <Dialog.Close aria-label="Close reward result" className="absolute -right-1 -top-10 grid h-8 w-8 place-items-center rounded-full border-2 border-white text-white"><X className="h-4 w-4" /></Dialog.Close>
          <Dialog.Title className="sr-only">অভিনন্দন! আপনি পেয়েছেন</Dialog.Title>
          <Dialog.Description className="sr-only">আপনার পুরস্কার ওয়ালেটে যোগ হয়েছে।</Dialog.Description>
          <div className="relative">
            <img src={winFrame.url} alt="অভিনন্দন! আপনি পেয়েছেন" width={1264} height={848} className="reward-result-pop w-full object-contain" />
            <p translate="no" className="absolute left-1/2 top-[68%] w-full -translate-x-1/2 -translate-y-1/2 text-[34px] font-extrabold tracking-tight text-home-hot drop-shadow-[0_1px_0_rgba(255,255,255,0.6)]">{claim ? money(claim.reward_amount) : ""}</p>
          </div>
          <button type="button" onClick={onClose} className="relative -mt-4 w-[70%] rounded-full bg-linear-to-b from-home-gold to-home-gold/70 py-2.5 text-[17px] font-extrabold text-home-bg shadow-lg active:scale-95">ঠিক আছে</button>
        </Dialog.Content>
      </RewardThemeScope></Dialog.Portal>
    </Dialog.Root>
  );
}

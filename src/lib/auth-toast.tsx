import { toast } from "@/lib/i18n/toast";

/** Red top banner used for failed login attempts (auto-dismiss in 2s). */
export function showLoginFailed() {
  toast.custom(
    () => (
      <div className="w-[92vw] max-w-md rounded-2xl bg-dep-red px-5 py-4 text-dep-card shadow-lg">
        <p className="text-lg font-bold">লগইন ব্যর্থ</p>
        <p className="mt-1 text-base">ভুল ফোন নম্বর বা পাসওয়ার্ড</p>
      </div>
    ),
    { position: "top-center", duration: 2000 },
  );
}

/** Dark top-bar banner shown on the home page right after registration. */
export function showAccountCreated() {
  toast.custom(
    () => (
      <div className="w-[94vw] max-w-md rounded-xl bg-card px-4 py-3 text-card-foreground shadow-[0_10px_30px_-12px_rgba(0,0,0,0.6)]">
        <p className="text-base font-bold">Success!</p>
        <p className="mt-0.5 text-[15px]">Account created successfully</p>
      </div>
    ),
    { position: "top-center", duration: 2000 },
  );
}

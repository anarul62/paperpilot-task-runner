import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { supabase } from "@/integrations/supabase/client";
import {
  loginAccountRemote,
  registerAccountRemote,
  rememberRefFromUrl,
  restoreSessionFromDb,
} from "@/lib/user-data";
import { linkReferral } from "@/lib/agents.functions";
import { normalizePhone, phoneAuthError } from "@/lib/phone-auth";
import { CheckBadge, PasswordField, PhoneField, SubmitButton, TextField } from "./AuthFields";
import { GoogleAuthButton } from "./GoogleAuthButton";

type Stage = "credentials" | "verify" | "new-password";

export function CloudAuthForm({ register = false, recovery = false }: { register?: boolean; recovery?: boolean }) {
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [refCode, setRefCode] = useState("");
  const [code, setCode] = useState("");
  const [agree, setAgree] = useState(true);
  const [stage, setStage] = useState<Stage>("credentials");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (!register) return;
    try {
      rememberRefFromUrl();
      setRefCode(window.localStorage.getItem("rdx_pending_ref") ?? "");
    } catch {
      setRefCode("");
    }
  }, [register]);

  async function openAccount() {
    const account = await restoreSessionFromDb();
    if (!account) throw new Error("Account could not be restored");
    const ref = refCode.trim().slice(0, 40);
    if (register && ref) {
      try {
        await linkReferral({ data: { ref } });
        window.localStorage.removeItem("rdx_pending_ref");
      } catch {
        toast.error("রেজিস্ট্রেশন হয়েছে, তবে রেফারেল কোডটি সংযুক্ত করা যায়নি।");
      }
    }
    try { window.sessionStorage.setItem("reward_popup_requested", "1"); window.sessionStorage.setItem("promotion_message_requested", "1"); } catch { /* Manual rewards still open normally. */ }
    await navigate({ to: "/home" });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setMessage("");

    if (stage === "verify") {
      setBusy(true);
      try {
        const { error } = await supabase.auth.verifyOtp({ phone, token: code.trim(), type: "sms" });
        if (error) throw error;
        if (recovery) {
          setPassword("");
          setConfirm("");
          setStage("new-password");
          setMessage("মোবাইল নম্বর যাচাই হয়েছে। এখন নতুন পাসওয়ার্ড দিন।");
        } else {
          await openAccount();
        }
      } catch (error) {
        setMessage(phoneAuthError(error));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (stage === "new-password") {
      if (password.length < 6) {
        setMessage("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
        return;
      }
      if (password !== confirm) {
        setMessage("পাসওয়ার্ড মিলছে না");
        return;
      }
      setBusy(true);
      try {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        await openAccount();
      } catch (error) {
        setMessage(phoneAuthError(error));
      } finally {
        setBusy(false);
      }
      return;
    }

    const normalized = normalizePhone(phoneInput);
    if (!normalized) {
      setMessage("সঠিক মোবাইল নম্বর দিন।");
      return;
    }
    if (!recovery && password.length < 6) {
      setMessage("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
      return;
    }
    if (register && password !== confirm) {
      setMessage("পাসওয়ার্ড মিলছে না");
      return;
    }
    if (register && !agree) {
      setMessage("শর্তাবলী মেনে নিন");
      return;
    }
    if (register) {
      try {
        const ref = refCode.trim().slice(0, 40);
        if (ref) window.localStorage.setItem("rdx_pending_ref", ref);
        else window.localStorage.removeItem("rdx_pending_ref");
      } catch {
        /* The entered code still remains in this form's state. */
      }
    }

    setBusy(true);
    setPhone(normalized);
    try {
      if (recovery) {
        const { error } = await supabase.auth.signInWithOtp({
          phone: normalized,
          options: { shouldCreateUser: false },
        });
        if (error) throw error;
        setStage("verify");
        setMessage(`${normalized} নম্বরে পাঠানো SMS কোডটি দিন।`);
      } else if (register) {
        const result = await registerAccountRemote(normalized, password);
        if (!result.ok) throw new Error(result.error);
        await openAccount();
      } else {
        const result = await loginAccountRemote(normalized, password);
        if (!result.ok) throw new Error(result.error);
        try { window.sessionStorage.setItem("promotion_message_requested", "1"); } catch { /* The initial member visit still shows the announcement. */ }
        await navigate({ to: "/home" });
      }
    } catch (error) {
      setMessage(phoneAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  const buttonText = busy
    ? "অপেক্ষা করুন…"
    : stage === "verify"
      ? "যাচাই করুন"
      : stage === "new-password"
        ? "নতুন পাসওয়ার্ড সংরক্ষণ করুন"
        : recovery
          ? "SMS কোড পাঠান"
          : register
            ? "রেজিস্ট্রেশন"
            : "লগইন";

  return <>
    <form onSubmit={submit} className="space-y-4">
      {recovery && stage === "credentials" && <p className="text-sm text-auth-gold">OTP ছাড়া তৈরি নম্বর-অ্যাকাউন্টে SMS দিয়ে পাসওয়ার্ড উদ্ধার করা যায় না। পাসওয়ার্ড ভুলে গেলে সহায়তার জন্য যোগাযোগ করুন।</p>}
      {stage === "credentials" && <>
        <PhoneField value={phoneInput} onChange={setPhoneInput} placeholder="মোবাইল নম্বর" />
        {!recovery && <PasswordField
          id="password"
          placeholder="পাসওয়ার্ড"
          value={password}
          onChange={(value) => { setPassword(value); setMessage(""); }}
          autoComplete={register ? "new-password" : "current-password"}
          bengali
        />}
        {register && <>
          <PasswordField
            id="confirm-password"
            placeholder="পাসওয়ার্ড নিশ্চিত করুন"
            value={confirm}
            onChange={(value) => { setConfirm(value); setMessage(""); }}
            autoComplete="new-password"
            bengali
          />
          <TextField
            id="refcode"
            placeholder="রেফার কোড (ঐচ্ছিক)"
            value={refCode}
            onChange={setRefCode}
            icon={ShieldCheck}
            maxLength={40}
          />
          <CheckBadge
            checked={agree}
            onToggle={() => setAgree((value) => !value)}
            label="আমি শর্তাবলীতে সম্মত এবং নিশ্চিত করছি যে আমার বয়স কমপক্ষে ১৯ বছর। ব্যবহারের শর্ত ও গোপনীয়তা নীতি"
          />
        </>}
      </>}

      {stage === "verify" && <label className="block text-sm font-semibold text-white">
        SMS যাচাই কোড
        <input
          aria-label="SMS যাচাই কোড"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6,8}"
          maxLength={8}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          className="mt-2 h-12 w-full rounded-xl border border-auth-line bg-auth-bg/60 px-3 text-foreground"
          placeholder="৬–৮ সংখ্যার কোড"
        />
      </label>}

      {stage === "new-password" && <>
        <PasswordField id="new-password" placeholder="নতুন পাসওয়ার্ড" value={password} onChange={setPassword} autoComplete="new-password" bengali />
        <PasswordField id="confirm-new-password" placeholder="পাসওয়ার্ড নিশ্চিত করুন" value={confirm} onChange={setConfirm} autoComplete="new-password" bengali />
      </>}

      {message && <p role="status" className="text-sm text-auth-gold">{message}</p>}
      <SubmitButton disabled={busy}>{buttonText}</SubmitButton>

      {stage === "credentials" && !register && !recovery && <Link to="/forgot-password" className="block text-right text-sm font-semibold text-home-gold">
        পাসওয়ার্ড ভুলে গেছেন?
      </Link>}
      {stage !== "credentials" && <button
        type="button"
        onClick={() => {
          setStage("credentials");
          setCode("");
          setMessage("");
        }}
        className="w-full text-sm font-semibold text-home-gold"
      >
        ফিরে যান
      </button>}
    </form>
    {stage === "credentials" && !recovery && <GoogleAuthButton bengali />}
  </>;
}

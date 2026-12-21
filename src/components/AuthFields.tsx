import { Eye, EyeOff, Lock, ShieldCheck, User } from "lucide-react";
import { useState } from "react";

const fieldClasses =
  "flex items-center gap-3 rounded-xl border border-[#2f7a68] bg-[#0d453a] px-3.5 py-2.5 transition-all duration-200 focus-within:border-[#3fd6a8] focus-within:shadow-[0_0_14px_-3px_rgba(63,214,168,0.7)]";

const inputClasses =
  "min-w-0 w-full flex-1 bg-transparent text-sm font-semibold text-white outline-none placeholder:text-[#3fd6a8]";


export function PhoneField({
  id = "phone",
  value,
  onChange,
  placeholder = "Username",
}: {
  id?: string;
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
}) {
  const Icon = placeholder.toLowerCase().includes("mobile") ? ShieldCheck : User;
  return (
    <div className={fieldClasses}>
      <Icon className="h-5 w-5 shrink-0 text-[#3fd6a8]" />
      <input
        id={id}
        name={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        aria-label={placeholder}
        required
        maxLength={24}
        placeholder={placeholder}
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        className={inputClasses}
      />
    </div>
  );
}

export function PasswordField({
  id,
  placeholder,
  value,
  onChange,
  bengali = false,
  autoComplete = "current-password",
}: {
  id: string;
  placeholder: string;
  value?: string;
  onChange?: (v: string) => void;
  bengali?: boolean;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={fieldClasses}>
      <Lock className="h-5 w-5 shrink-0 text-[#3fd6a8]" />
      <input
        id={id}
        name={id}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        aria-label={placeholder}
        required
        minLength={6}
        maxLength={80}
        placeholder={placeholder}
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        className={inputClasses}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={
          bengali
            ? visible
              ? "পাসওয়ার্ড লুকান"
              : "পাসওয়ার্ড দেখুন"
            : visible
              ? "Hide password"
              : "Show password"
        }
        className="shrink-0 text-[#3fd6a8]"
      >
        {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
  );
}

export function CheckBadge({
  checked,
  onToggle,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex w-full items-start gap-3 text-left"
    >
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[#ffd028] bg-[#ffd028]">
        {checked ? (
          <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5 text-[#0b3c33]"
            fill="none"
            stroke="currentColor"
            strokeWidth={4}
            strokeLinecap="round"
          >
            <path d="M4 12l6 6L20 6" />
          </svg>
        ) : null}
      </span>
      <span className="text-xs leading-snug text-white">{label}</span>

    </button>
  );
}

export function SubmitButton({
  children,
  disabled,
}: {
  children: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="w-full rounded-xl bg-[#ffd028] py-2.5 text-base font-bold text-[#5a3d00] shadow-[0_4px_18px_-6px_rgba(255,208,40,0.9)] transition-opacity hover:opacity-95 disabled:opacity-70"
    >
      {children}
    </button>
  );
}

export function TextField({
  id,
  placeholder,
  value,
  onChange,
  icon: Icon = User,
  maxLength,
}: {
  id: string;
  placeholder: string;
  value?: string;
  onChange?: (v: string) => void;
  icon?: typeof User;
  maxLength?: number;
}) {
  return (
    <div className={fieldClasses}>
      <Icon className="h-5 w-5 shrink-0 text-[#3fd6a8]" />
      <input
        id={id}
        name={id}
        type="text"
        aria-label={placeholder}
        placeholder={placeholder}
        maxLength={maxLength}
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        className={inputClasses}
      />
    </div>
  );
}

/** Red asterisk marker shown to the left of a required auth field. */
export function Required({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className="w-2 shrink-0 text-base text-[#ff5a6e]">*</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

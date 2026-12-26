import { useContext } from "react";
import authBg from "@/assets/auth-owner-background.png.asset.json";
import { WebsiteThemeContext } from "./WebsiteThemeContext";

/** Shared owner-configured artwork; colors and sign-in behavior stay independent. */
export function AuthGlowBackground() {
  const theme = useContext(WebsiteThemeContext);
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden bg-auth-bg">
      <img
        data-testid="auth-background"
        src={theme.authBackground || authBg.url}
        alt=""
        width={1079}
        height={1920}
        fetchPriority="high"
        className="absolute inset-0 h-full w-full object-cover"
      />
    </div>
  );
}

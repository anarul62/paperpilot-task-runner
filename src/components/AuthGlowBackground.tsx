import authBg from "@/assets/v81-restored-em-auth-bg.jpg.asset.json";

/**
 * Emerald/gold backdrop used by the login and register pages:
 * a generated luxury emerald photo base plus animated glow orbs on top.
 */
export function AuthGlowBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden bg-auth-bg">
      {/* generated emerald + gold base image */}
      <img
        src={authBg.url}
        alt=""
        width={912}
        height={1600}
        className="absolute inset-0 h-full w-full object-cover opacity-90"
      />

      {/* emerald tint so the panel stays readable */}
      <div className="absolute inset-0 bg-gradient-to-b from-auth-bg/70 via-auth-bg/45 to-auth-bg/90" />

      {/* slow rotating sheen */}
      <div className="absolute left-1/2 top-1/2 h-[180vmax] w-[180vmax] -translate-x-1/2 -translate-y-1/2 animate-auth-sheen bg-[conic-gradient(from_0deg,transparent_0deg,oklch(0.64_0.17_150/0.14)_60deg,transparent_140deg,oklch(0.85_0.16_88/0.1)_220deg,transparent_320deg)]" />

      {/* drifting colour orbs */}
      <div className="absolute -left-24 top-10 h-72 w-72 animate-auth-orb-a rounded-full bg-auth-green/30 blur-[70px]" />
      <div className="absolute -right-20 top-1/3 h-80 w-80 animate-auth-orb-b rounded-full bg-auth-gold/20 blur-[80px]" />
      <div className="absolute bottom-0 left-1/4 h-64 w-64 animate-auth-orb-c rounded-full bg-home-neon/20 blur-[70px]" />

      {/* gold hairline grid + vignette */}
      <div className="absolute inset-0 bg-[linear-gradient(oklch(0.85_0.16_88/0.05)_1px,transparent_1px),linear-gradient(90deg,oklch(0.85_0.16_88/0.05)_1px,transparent_1px)] bg-[size:38px_38px]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_38%,oklch(0.1_0.025_163/0.9)_100%)]" />
    </div>
  );
}

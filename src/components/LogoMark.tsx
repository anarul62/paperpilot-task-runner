import { useBranding } from "@/lib/branding";

/**
 * "Emerald forge" logo animation: the mark flips up out of the floor, a gold
 * light sweeps across it, emerald rings pulse outward and sparks rise.
 */
export function LogoMark({
  className = "h-14 w-auto max-w-[60vw]",
  rings = true,
  sparks = false,
}: {
  className?: string;
  rings?: boolean;
  sparks?: boolean;
}) {
  const brand = useBranding();
  return (
    <div className="relative flex items-center justify-center">
      {rings ? (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-[130%] w-[115%] animate-forge-ring rounded-full border border-auth-green/60"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-[130%] w-[115%] animate-forge-ring rounded-full border border-auth-gold/50 [animation-delay:1.3s]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-[120%] w-[70%] animate-forge-orbit"
          >
            <span className="absolute -top-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-auth-gold shadow-[0_0_10px_var(--auth-gold)]" />
          </span>
        </>
      ) : null}

      {sparks ? (
        <>
          <span className="animate-forge-spark pointer-events-none absolute bottom-0 left-[18%] h-1.5 w-1.5 rounded-full bg-auth-gold shadow-[0_0_8px_var(--auth-gold)]" />
          <span className="animate-forge-spark pointer-events-none absolute bottom-0 right-[22%] h-2 w-2 rounded-full bg-auth-green shadow-[0_0_8px_var(--auth-green)] [animation-delay:0.5s]" />
          <span className="animate-forge-spark pointer-events-none absolute bottom-0 left-[46%] h-1 w-1 rounded-full bg-home-neon shadow-[0_0_8px_var(--home-neon)] [animation-delay:1s]" />
        </>
      ) : null}

      <div className="animate-forge-in">
        <div className="relative overflow-hidden rounded-2xl px-2 py-1 animate-forge-breathe">
          <img src={brand.logo} alt={brand.siteName} data-downloadable width={1498} height={350} className={`object-contain ${className}`} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-forge-sweep bg-gradient-to-r from-transparent via-auth-gold/70 to-transparent"
          />
        </div>
      </div>
    </div>
  );
}

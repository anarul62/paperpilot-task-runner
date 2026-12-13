/**
 * The panel now uses one access password at the door only — sections inside are
 * open, so this gate simply renders its children.
 */
export function TotpGate({ children }: { title: string; children: React.ReactNode }) {
   
  return <>{children}</>;
}

/** No extra confirmation is required inside the panel any more. */
export async function requireTotp() {
  return true;
}

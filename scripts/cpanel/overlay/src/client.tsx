import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { StartClient } from "@tanstack/react-start/client";
import { restoreSessionFromDb } from "@/lib/user-data";

/** Pages read the signed-in member as they open, so a refresh must restore the member first. */
async function openWebsite() {
  const limit = new Promise((resolve) => { window.setTimeout(resolve, 3000); });
  await Promise.race([restoreSessionFromDb().catch(() => null), limit]);
  startTransition(() => {
    hydrateRoot(document, <StrictMode><StartClient /></StrictMode>);
  });
}

void openWebsite();

import { clearWallet, getCurrentAccount, getPhone, getWallet, setWallet } from "@/lib/user-data";
import { getMyWallets } from "@/lib/wallets.functions";

const METHODS = ["bkash", "nagad", "easypaisa", "jazzcash", "trc20", "bep20"];

/** Pulls the player's saved wallets from the server (so admin edits replace old local values). */
export async function syncMyWallets(): Promise<boolean> {
  const acc = getCurrentAccount();
  // Drop old device-wide wallet keys (they leaked one user's wallet into other accounts).
  for (const m of METHODS) {
    localStorage.removeItem(`wd-addr-${m}`);
    localStorage.removeItem(`wd-name-${m}`);
  }
  if (!acc) return false;
  try {
    const w = await getMyWallets({ data: { phone: acc.phone, password: acc.password || "" } });
    let changed = false;
    for (const m of METHODS) {
      const num = w[`m_${m}`];
      const name = w[`m_${m}_name`];
      if (num === "") {
        // Admin deleted this wallet: drop the local copy too.
        if (m === "bkash" || m === "nagad") {
          if (getWallet(m)) {
            clearWallet(m);
            changed = true;
          }
        } else if (localStorage.getItem(`wd-addr-${getPhone()}-${m}`)) {
          localStorage.removeItem(`wd-addr-${getPhone()}-${m}`);
          changed = true;
        }
        if (localStorage.getItem(`wd-name-${getPhone()}-${m}`)) {
          localStorage.removeItem(`wd-name-${getPhone()}-${m}`);
          changed = true;
        }
        continue;
      }
      if (num) {
        if (m === "bkash" || m === "nagad") {
          if (getWallet(m) !== num) {
            setWallet(num, m);
            changed = true;
          }
        } else if (localStorage.getItem(`wd-addr-${getPhone()}-${m}`) !== num) {
          localStorage.setItem(`wd-addr-${getPhone()}-${m}`, num);
          changed = true;
        }
      }
      if (name !== undefined && name !== "" && localStorage.getItem(`wd-name-${getPhone()}-${m}`) !== name) {
        localStorage.setItem(`wd-name-${getPhone()}-${m}`, name);
        changed = true;
      }
    }
    return changed;
  } catch {
    return false;
  }
}

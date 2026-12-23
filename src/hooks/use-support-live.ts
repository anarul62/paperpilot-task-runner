import { useEffect } from "react";
import { REALTIME_SUBSCRIBE_STATES } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** Data-free private notifications; recover missed events on reconnect or focus. */
export function useSupportLive(refresh: () => void, enabled: boolean, admin = false) {
  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let connected = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let remove: (() => void) | undefined;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { if (!disposed) refresh(); }, 100);
    };
    supabase.auth.getSession().then(({ data }) => {
      if (disposed || !data.session) return;
      const topic = admin ? "support:admin" : `support:user:${data.session.user.id}`;
      const channel = supabase.channel(topic, { config: { private: true } })
        .on("broadcast", { event: "changed" }, schedule)
        .subscribe((status) => {
          connected = status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED;
          if (connected) schedule();
        });
      remove = () => { supabase.removeChannel(channel).catch(() => undefined); };
    }).catch(() => undefined);
    const fallback = setInterval(() => { if (!connected) schedule(); }, admin ? 3000 : 15000);
    window.addEventListener("focus", schedule);
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      clearInterval(fallback);
      window.removeEventListener("focus", schedule);
      remove?.();
    };
  }, [refresh, enabled, admin]);
}

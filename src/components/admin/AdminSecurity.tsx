import { useEffect, useState } from "react";
import { Laptop, Lock, Unlock } from "lucide-react";
import { admBtn, AdminCard } from "@/components/admin/AdminShell";
import { adminPass } from "@/lib/admin-data";
import {
  adminListDevices,
  adminSetDeviceLock,
} from "@/lib/admin-auth.functions";
import { deviceId as myDeviceId } from "@/lib/admin-device";

type DeviceRow = {
  device_id: string;
  label: string;
  user_agent: string;
  fails: number;
  locked: boolean;
  last_seen: string;
  owner?: boolean;
  last_login?: string | null;
  serial?: string | null;
};


/** Device lock/unlock list — no extra password needed inside the panel. */
export function AdminSecurity() {
  return <DeviceList />;
}

function DeviceList() {
  const [rows, setRows] = useState<DeviceRow[]>([]);
  const mine = myDeviceId();

  const load = () => {
    void adminListDevices({ data: { credential: adminPass() } })
      .then((list) => setRows((list ?? []) as DeviceRow[]))
      .catch(() => undefined);
  };

  useEffect(() => {
    load();
    const t = window.setInterval(load, 8000);
    return () => window.clearInterval(t);
  }, []);

  const toggle = (row: DeviceRow) => {
    if (row.device_id === mine && !row.locked) {
      if (!window.confirm("This is your own device. If locked, you cannot access from here.")) return;
    }
    void adminSetDeviceLock({
      data: { credential: adminPass(), deviceId: row.device_id, locked: !row.locked },
    })
      .then(() => load())
      .catch(() => undefined);
  };

  return (
    <AdminCard title="Devices (Lock / Unlock)">



      <ul className="mt-3 space-y-2">
        {rows.length === 0 ? (
          <li className="text-[14px] text-foreground/60">No devices.</li>
        ) : null}
        {rows.map((row) => (
          <li
            key={row.device_id}
            className="rounded-xl border border-adm-border bg-adm-red-dark px-3 py-3"
          >
            <div className="flex items-center gap-2">
              <Laptop className="h-4 w-4 text-adm-blue" />
              <p className="flex-1 text-[14px] font-bold">
                {row.label || "Unknown device"}
                {row.device_id === mine ? " (This device)" : ""}
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  row.owner ? "bg-adm-blue text-adm-bg" : row.locked ? "bg-red-600" : "bg-emerald-600"
                }`}
              >
                {row.owner ? "TRUSTED" : row.locked ? "LOCKED" : "OPEN"}
              </span>
            </div>
            <p className="mt-1 break-all text-[11px] text-foreground/55">
              ID: {row.device_id.slice(0, 12)}… · Invalid attempt: {row.fails}
            </p>
            <p className="mt-0.5 break-all text-[11px] text-foreground/55">
              Serial: {row.serial || "Unverified"}
            </p>
            <p className="mt-0.5 text-[11px] text-foreground/55">
              Last seen: {new Date(row.last_seen).toLocaleString("en-GB")}
            </p>
            <p className="mt-0.5 text-[11px] text-foreground/55">
              Login:{" "}
              {row.last_login ? new Date(row.last_login).toLocaleString("en-GB") : "Never"}
            </p>

            <button
              type="button"
              onClick={() => toggle(row)}
              className={`${admBtn} mt-2 flex w-full items-center justify-center gap-2 ${
                row.locked ? "bg-emerald-600" : "bg-red-600"
              }`}
            >
              {row.locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              {row.locked ? "Unlock this device" : "Lock this device"}
            </button>
          </li>
        ))}
      </ul>
    </AdminCard>
  );
}

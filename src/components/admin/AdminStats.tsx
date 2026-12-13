import {
  ArrowLeftRight,
  BarChart3,
  LineChart as LineIcon,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useEffect, useState } from "react";
import type { Account, MoneyRecord } from "@/lib/user-data";
import { getTodayBetStats } from "@/lib/bet-stats.functions";
import { adminPass } from "@/lib/admin-data";
import type { AdminSection } from "@/components/admin/AdminShell";

const dayKey = (d: Date) => d.toDateString();
const ok = (r: MoneyRecord) => r.status === "success";
const sum = (rows: MoneyRecord[]) => rows.reduce((t, r) => t + r.amount, 0);
const tk = (n: number) => `৳${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const C = {
  blue: "var(--adm-blue)",
  green: "var(--adm-green)",
  red: "var(--destructive)",
  amber: "var(--adm-amber)",
  grid: "var(--adm-border)",
};

function Panel({ title, Icon, color, right, children }: {
  title: string; Icon: typeof Users; color: string; right?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl bg-adm-panel p-4 shadow-[0_2px_12px_-6px_rgba(0,0,0,0.18)]">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold" style={{ color }}>
          <Icon className="h-4 w-4" /> {title}
        </h3>
        {right}
      </div>
      {children}
    </section>
  );
}

export function AdminStats({ users, deposits, withdrawals, onSection }: {
  users: Account[]; deposits: MoneyRecord[]; withdrawals: MoneyRecord[]; onSection?: (s: AdminSection) => void;
}) {
  const [bets, setBets] = useState({ bet: 0, win: 0, profit: 0 });
  useEffect(() => {
    void getTodayBetStats({ data: { password: adminPass() } }).then(setBets).catch(() => undefined);
  }, []);
  const okDep = deposits.filter(ok);
  const okWd = withdrawals.filter(ok);
  const totalBalance = users.reduce((t, u) => t + (u.balance ?? 0), 0);
  const activeIds = new Set(deposits.map((d) => (d as { phone?: string }).phone).filter(Boolean));
  const active = activeIds.size || users.filter((u) => (u.balance ?? 0) > 0).length;
  const [clock, setClock] = useState(0);
  useEffect(() => { setClock(Date.now()); }, []);
  const todayStr = new Date(clock).toISOString().slice(0, 10);
  const joinedToday = users.filter((u) => u.joined === todayStr).length;

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(clock);
    d.setDate(d.getDate() - (6 - i));
    const k = dayKey(d);
    const dep = sum(okDep.filter((r) => dayKey(new Date(r.createdAt)) === k));
    const wd = sum(okWd.filter((r) => dayKey(new Date(r.createdAt)) === k));
    return { day: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }), pl: dep - wd, dep, wd };
  });
  const weekPL = days.reduce((t, d) => t + d.pl, 0);
  const today = days[6] ?? { day: "", pl: 0, dep: 0, wd: 0 };

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (5 - i), 1);
    const key = d.toISOString().slice(0, 7);
    return { m: d.toLocaleDateString("en-US", { month: "short" }), users: users.filter((u) => u.joined?.startsWith(key)).length };
  });
  const newUsers6 = months.reduce((t, m) => t + m.users, 0);

  const cards = [
    { label: "TOTAL USERS", value: String(users.length), Icon: Users, color: C.blue },
    { label: "ACTIVE USERS", value: String(active), Icon: UserCheck, color: C.green },
    { label: "TODAY JOINED", value: String(joinedToday), Icon: UserPlus, color: C.red },
    { label: "WALLET BALANCE", value: tk(totalBalance), Icon: Wallet, color: C.amber },
  ];

  
  
  const tiles: { label: string; value: string; to?: AdminSection }[] = [
    { label: "Total User Join", value: String(joinedToday), to: "users" },
    { label: "Today's Recharge", value: n2(sum(okDep.filter(isToday))), to: "deposits" },
    { label: "Today's Withdrawal", value: n2(sum(okWd.filter(isToday))), to: "withdrawals" },
    { label: "User Balance", value: n2(totalBalance), to: "users" },
    { label: "Total Users", value: String(users.length), to: "users" },
    { label: "Pending Recharge", value: n2(sum(deposits.filter((d) => d.status === "pending"))) },
    { label: "Success Recharge", value: n2(sum(okDep)), to: "deposits" },
    { label: "Total Withdrawal", value: n2(sum(okWd)), to: "withdrawals" },
    { label: "Withdrawal Requests", value: String(withdrawals.filter((w) => w.status === "pending").length) },
    { label: "Today's total bet", value: bets.bet.toFixed(2), to: "users" },
    { label: "Today's total win", value: bets.win.toFixed(2), to: "users" },
    { label: "Today's profit", value: bets.profit.toFixed(2), to: "users" },
  ];

  const pie = [
    { name: "Deposit", value: today.dep, color: C.green },
    { name: "Withdrawal", value: today.wd, color: C.red },
  ];
  const pieData = pie.some((p) => p.value > 0) ? pie : [{ name: "No data", value: 1, color: C.grid }];
  const axis = { fontSize: 10, fill: "currentColor" };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(({ label, value, Icon, color }) => (
          <div key={label} className="rounded-xl border-l-4 bg-adm-panel p-3 shadow-[0_2px_12px_-6px_rgba(0,0,0,0.18)]" style={{ borderLeftColor: color }}>
            <p className="text-[12px] font-medium" style={{ color }}>{label}</p>
            <div className="mt-1 flex items-center justify-between">
              <p className="truncate text-[18px] font-semibold">{value}</p>
              <Icon className="h-4 w-4 shrink-0" style={{ color }} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl bg-adm-panel p-4 shadow-[0_2px_12px_-6px_rgba(0,0,0,0.18)]">
            <p className="text-[13px] text-foreground/75">{t.label}</p>
            <p className="mt-1 truncate text-[22px] font-semibold" style={{ color: C.green }}>{t.value}</p>
            {t.to && onSection ? (
              <button type="button" onClick={() => onSection(t.to!)} className="mt-1 text-[13px]" style={{ color: C.green }}>
                See in Detail
              </button>
            ) : null}
          </div>
        ))}
      </div>

      <Panel title="Profit/Loss (7 Days)" Icon={LineIcon} color={C.blue}
        right={<span className="rounded-md bg-adm-blue px-2 py-0.5 text-[11px] font-bold">{tk(weekPL)}</span>}>
        <div className="h-48 text-foreground/60">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={days} margin={{ left: -10, right: 8 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="day" tick={axis} axisLine={false} tickLine={false} />
              <YAxis tick={axis} axisLine={false} tickLine={false} width={50} />
              <Tooltip formatter={(v: number) => tk(v)} />
              <Area type="monotone" dataKey="pl" stroke={C.blue} fill={C.blue} fillOpacity={0.12} strokeWidth={2} dot={{ r: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel title="Today's Performance" Icon={BarChart3} color={C.green}>
        <p className="text-center text-[20px] font-semibold" style={{ color: today.pl >= 0 ? C.green : C.red }}>{tk(Math.abs(today.pl))}</p>
        <p className="text-center text-[12px] text-foreground/60">{today.pl >= 0 ? "Profit Today" : "Loss Today"}</p>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={pieData} dataKey="value" innerRadius={42} outerRadius={70} stroke="none">
                {pieData.map((p) => <Cell key={p.name} fill={p.color} />)}
              </Pie>
              <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel title="Deposit vs Withdrawal" Icon={ArrowLeftRight} color={C.blue}>
        <div className="grid grid-cols-2 text-center">
          <div><p className="text-[16px] font-semibold" style={{ color: C.green }}>{tk(sum(okDep))}</p><p className="text-[11px] text-foreground/60">Total Deposit</p></div>
          <div><p className="text-[16px] font-semibold" style={{ color: C.red }}>{tk(sum(okWd))}</p><p className="text-[11px] text-foreground/60">Total Withdrawal</p></div>
        </div>
        <div className="mt-2 h-44 text-foreground/60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={days} margin={{ left: -10, right: 8 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="day" tick={axis} axisLine={false} tickLine={false} />
              <YAxis tick={axis} axisLine={false} tickLine={false} width={50} />
              <Tooltip formatter={(v: number) => tk(v)} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="dep" name="Deposit" fill={C.green} radius={[3, 3, 0, 0]} />
              <Bar dataKey="wd" name="Withdrawal" fill={C.red} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel title="User Growth (6 Months)" Icon={UserPlus} color={C.amber}>
        <p className="text-center text-[20px] font-semibold" style={{ color: C.amber }}>{newUsers6}</p>
        <p className="text-center text-[12px] text-foreground/60">New Users</p>
        <div className="mt-2 h-40 text-foreground/60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={months} margin={{ left: -20, right: 8 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="m" tick={axis} axisLine={false} tickLine={false} />
              <YAxis tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="users" fill={C.amber} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  );
}

const isToday = (r: MoneyRecord) => dayKey(new Date(r.createdAt)) === dayKey(new Date());

const n2 = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

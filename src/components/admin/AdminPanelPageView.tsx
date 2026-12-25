import { adminPass } from "@/lib/admin-data";


import { toast } from "sonner";
import { AdminCard, AdminShell } from "@/components/admin/AdminShell";
import { AdminStats } from "@/components/admin/AdminStats";
import { AdminRequestTable } from "@/components/admin/AdminRequestTable";
import { AdminFinanceBot } from "@/components/admin/AdminFinanceBot";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { AdminModifyWallet } from "@/components/admin/AdminModifyWallet";
import { AdminAgents } from "@/components/admin/AdminAgents";
import { AdminDemo } from "@/components/admin/AdminDemo";
import { AdminBlock } from "@/components/admin/AdminBlock";
import { AdminDepositSettings } from "@/components/admin/AdminDepositSettings";
import { AdminRewards } from "@/components/admin/AdminRewards";
import { AdminWithdrawSettings } from "@/components/admin/AdminWithdrawSettings";
import { AdminGames } from "@/components/admin/AdminGames";
import { AdminApp } from "@/components/admin/AdminApp";
import { AdminSeo } from "@/components/admin/AdminSeo";
import { AdminSearchConsole } from "@/components/admin/AdminSearchConsole";
import { AdminNotify } from "@/components/admin/AdminNotify";

import { AdminSendMoneyLogs } from "@/components/admin/AdminSendMoneyLogs";
import { AdminSupport } from "@/components/admin/AdminSupport";
import { saveSettings } from "@/lib/admin-data";
import { saveBlockSettings } from "@/lib/site.functions";
import { createDemoAccount, deleteAccount, listAccounts, resetWithdrawals, resetDeposits, updateAccountByPhone, generateUid } from "@/lib/user-data";
import { deleteAppAccount, patchAppAccount } from "@/lib/accounts.functions";
import { createDemoDeposit, resetDepositsRemote } from "@/lib/lgpay.functions";
import { resetWithdrawalsRemote } from "@/lib/withdrawals.functions";
import { TotpGate } from "@/components/admin/TotpGate";
import { AdminSecurity } from "@/components/admin/AdminSecurity";
import { AdminApiGame } from "@/components/admin/AdminApiGame";
import { AdminPromotionMessage } from "./AdminPromotionMessage";
import { AdminWebsite } from "@/components/admin/AdminWebsite";
import { AdminPasswordPage, AddAdminPage } from "@/components/admin/AdminManager";


import type { useAdminPanelPageState } from "./AdminPanelPage.state";
export function AdminPanelPageView({ section, setSection, me, can, users, deposits, withdrawals, settings, setSettings, resetting, resetAll, reload, manualDeposits, gatewayDeposits, uidByPhone, credit, approve, reject, manual, pendingWithdrawals }: ReturnType<typeof useAdminPanelPageState>) {
return (
    <AdminShell
      section={section}
      onSection={setSection}
      allowed={can}
      alertCount={pendingWithdrawals}
      onAlertClick={() => {
        if (typeof Notification !== "undefined" && Notification.permission === "default") {
          void Notification.requestPermission();
        }
        setSection("withdrawals");
      }}
    >
      {section === "dashboard" ? (
        <>
          <AdminStats users={users} deposits={deposits} withdrawals={withdrawals} onSection={setSection} />
          <div className="mt-3">
            <AdminCard title="Pending Requests">
              <p className="text-[15px]">
                Deposit: {deposits.filter((d) => d.status === "pending").length} · Withdrawal:{" "}
                {withdrawals.filter((w) => w.status === "pending").length}
              </p>
              <p className="mt-1 text-[15px]">Total Users: {users.length}</p>
            </AdminCard>
          </div>
        </>
      ) : null}

      {section === "deposits" ? (
        <AdminRequestTable
          title="Deposit Apply"
          rows={gatewayDeposits}
          uidByPhone={uidByPhone}
          kind="deposit"
          onApprove={approve("deposit")}
          onReject={reject("deposit")}
        />
      ) : null}

      {section === "manualDeposits" ? (
        <AdminRequestTable
          title="Manual Deposit Apply"
          rows={manualDeposits}
          uidByPhone={uidByPhone}
          kind="deposit"
          onApprove={approve("deposit")}
          onReject={reject("deposit")}
        />
      ) : null}

      {section === "smLogs" ? <AdminSendMoneyLogs /> : null}

      {section === "withdrawals" || section === "withdrawSent" || section === "withdrawRejected" ? (
        <AdminRequestTable
          key={section}
          title={
            section === "withdrawals"
              ? "Withdraw Apply E-Wallet"
              : section === "withdrawSent"
                ? "Withdraw Sent E-Wallet"
                : "Withdraw Reject E-Wallet"
          }
          rows={withdrawals.filter((w) => !/usdt|trc|bep/i.test(w.channel || ""))}
          uidByPhone={uidByPhone}
          kind="withdrawal"
          lockedView={section === "withdrawals" ? "pending" : section === "withdrawSent" ? "success" : "failed"}
          onApprove={approve("withdrawal")}
          onReject={reject("withdrawal")}
        />
      ) : null}

      {section === "usdtWithdrawals" || section === "usdtWithdrawSent" || section === "usdtWithdrawRejected" ? (
        <AdminRequestTable
          key={section}
          title={
            section === "usdtWithdrawals"
              ? "Withdraw Apply USDT"
              : section === "usdtWithdrawSent"
                ? "Withdraw Sent USDT"
                : "Withdraw Reject USDT"
          }
          rows={withdrawals.filter((w) => /usdt|trc|bep/i.test(w.channel || ""))}
          uidByPhone={uidByPhone}
          kind="withdrawal"
          lockedView={section === "usdtWithdrawals" ? "pending" : section === "usdtWithdrawSent" ? "success" : "failed"}
          onApprove={approve("withdrawal")}
          onReject={reject("withdrawal")}
        />
      ) : null}

      {section === "modBank" ? <AdminModifyWallet key="bank" kind="bank" title="Modify Bank" /> : null}
      {section === "modUsdt" ? <AdminModifyWallet key="usdt" kind="usdt" title="Modify USDT" /> : null}
      {section === "modEwallet" ? <AdminModifyWallet key="ewallet" kind="ewallet" title="Modify E-Wallet" /> : null}
      {section === "modUpi" ? <AdminModifyWallet key="upi" kind="upi" title="Modify UPI" /> : null}

      {section === "financeBot" ? <AdminFinanceBot /> : null}
      {section === "support" ? <AdminSupport /> : null}

      {section === "users" ? (
        <TotpGate title="Manage Users">
        <AdminUsers
          users={users}
          onRefresh={() => { reload(); toast.success("Refreshed"); }}
          onBalance={(phone, delta) => {
            credit(phone, delta);
            toast.success("Balance updated");
            reload();
          }}
          onToggleDemo={(phone, demo) => {
            updateAccountByPhone(phone, { demo });
            void patchAppAccount({ data: { password: adminPass(), phone, demo } }).catch(
              () => undefined,
            );
            reload();
          }}
          onToggleManual={(phone, blocked) => {
            updateAccountByPhone(phone, { manualBlocked: blocked });
            void patchAppAccount({
              data: { password: adminPass(), phone, manualBlocked: blocked },
            })
              .then(() => {
                toast.success(
                  blocked ? "Manual deposit disabled for this user" : "Manual deposit enabled for this user",
                );
                reload();
              })
              .catch(() => toast.error("Update failed"));
          }}
          onToggleTest={(phone, test) => {
            updateAccountByPhone(phone, { test });
            void patchAppAccount({
              data: { password: adminPass(), phone, testAccount: test },
            }).catch(() => undefined);
            reload();
          }}
          onCharge={(phone, charge) => {
            void patchAppAccount({
              data: { password: adminPass(), phone, cashoutCharge: charge },
            })
              .then(() => {
                toast.success(
                  charge === null
                    ? "Cashout fee reverted to auto calculation"
                    : `Cashout fee set to ৳${charge}`,
                );
                reload();
              })
              .catch(() => toast.error("Charge not set"));
          }}
          onPassword={(phone, newPassword) => {
            updateAccountByPhone(phone, { password: newPassword });
            void patchAppAccount({ data: { password: adminPass(), phone, newPassword } })
              .then(() => {
                toast.success("Password updated");
                reload();
              })
              .catch(() => toast.error("Password not updated"));
          }}
          onDelete={(phone) => {
            deleteAccount(phone);
            void deleteAppAccount({ data: { password: adminPass(), phone } }).catch(
              () => undefined,
            );
            toast.success("Account deleted");
            reload();
          }}
        />
        </TotpGate>
      ) : null}

      {section === "demo" ? (
        <TotpGate title="Demo Account">
        <AdminDemo
          users={users}
          onCreate={(phone, password, balance) => {
            const res = createDemoAccount(phone, password, balance);
            if (!res.ok) {
              toast.error(res.error);
              return;
            }
            toast.success("Demo account created");
            window.setTimeout(reload, 900);
          }}
          onManual={manual}
          onUidReset={(phone) => {
            const newUid = generateUid();
            const balance = Math.round((6000 + Math.random() * 12000) * 100) / 100;
            if (listAccounts().some((u) => u.phone === phone))
              updateAccountByPhone(phone, { balance });
            void patchAppAccount({ data: { password: adminPass(), phone, balance, newUid } })
              .then(() => {
                toast.success(`New UID ${newUid} • Balance ৳${balance.toFixed(2)}`);
                reload();
              })
              .catch(() => toast.error("Reset failed"));
          }}
          onBalance={(phone, delta) => {
            credit(phone, delta);
            toast.success("Balance updated");
            reload();
          }}
          onDelete={(phone) => {
            deleteAccount(phone);
            void deleteAppAccount({ data: { password: adminPass(), phone } }).catch(
              () => undefined,
            );
            toast.success("Demo account deleted");
            reload();
          }}
          onManualDeposit={(rec) => {
            const target = users.find((u) => u.phone === rec.phone);
            if (!target?.demo) {
              toast.error("Only possible on demo accounts");
              return;
            }
            void createDemoDeposit({
              data: {
                password: adminPass(),
                phone: rec.phone,
                amount: rec.amount,
                method: rec.method,
                status: rec.status,
                createdAt: rec.createdAt,
              },
            })
              .then(() => {
                toast.success("Added to deposit history");
                reload();
              })
              .catch(() => toast.error("Deposit not added"));
          }}
          onReset={(phone) => {
            resetWithdrawals(phone);
            resetDeposits(phone);
            void Promise.all([
              resetWithdrawalsRemote({ data: { password: adminPass(), phone } }),
              resetDepositsRemote({ data: { password: adminPass(), phone } }),
            ])
              .then(() => {
                toast.success("Deposit and withdrawal history reset");
                reload();
              })
              .catch(() => toast.error("Reset failed, please try again"));
          }}

        />
        </TotpGate>
      ) : null}

      {section === "withdrawSettings" ? <AdminWithdrawSettings /> : null}
      {section === "payment" ? (
        <TotpGate title="Deposit Settings">
          <AdminDepositSettings />
        </TotpGate>
      ) : null}

      {section === "rewards" ? <AdminRewards /> : null}

      {section === "games" ? (
        <TotpGate title="Fake Game Add">
          <AdminGames />
        </TotpGate>
      ) : null}

      {section === "app" ? (
        <TotpGate title="App Download APK">
          <AdminApp />
        </TotpGate>
      ) : null}

      {section === "seo" ? (
        <TotpGate title="Page SEO">
          <AdminSeo />
        </TotpGate>
      ) : null}

      {section === "gsc" ? (
        <TotpGate title="Google Search Data">
          <AdminSearchConsole />
        </TotpGate>
      ) : null}

      {section === "notify" ? (
        <TotpGate title="Member Notification">
          <AdminNotify password={adminPass()} />
        </TotpGate>
      ) : null}


      {section === "block" ? (
        <TotpGate title="Withdrawal Block">
        <AdminBlock
          settings={settings}
          onSave={(patch) => {
            setSettings(saveSettings(patch));
            void saveBlockSettings({ data: { password: adminPass(), ...patch } })
              .then((s) => setSettings((prev) => ({ ...prev, ...s })))
              .catch(() => toast.error("Settings not saved"));
          }}
        />
        </TotpGate>
      ) : null}

      {section === "security" ? <AdminSecurity /> : null}

      {section === "apiGame" ? <AdminApiGame onReset={resetAll} resetting={resetting} /> : null}

      {section === "website" ? <><AdminPromotionMessage /><AdminWebsite /></> : null}

      {section === "adminPassword" && me ? <AdminPasswordPage owner={me.owner} /> : null}
      {section === "addAdmin" ? <AddAdminPage /> : null}
      {section === "agentManage" ? <AdminAgents key="m" mode="manage" /> : null}
      {section === "agentDownline" ? <AdminAgents key="d" mode="downline" /> : null}
    </AdminShell>
  );
}

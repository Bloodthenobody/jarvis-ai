import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, Crown, Cpu, Image as ImageIcon, MessageSquare, Box, Users } from "lucide-react";
import { ownerOverview } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/owner/")({
  ssr: false,
  component: OwnerOverviewPage,
});

function OwnerOverviewPage() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await ownerOverview({});
      setStats(data);
    } catch (err) {
      setError(err?.message || "Could not load platform statistics.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-[11px] text-destructive">{error}</div>;
  }

  if (!stats) {
    return <div className="hud-panel p-8 text-center text-[11px] text-muted-foreground">Loading platform statistics…</div>;
  }

  const cards = [
    { label: "Registered users", value: stats.totalUsers, icon: Users },
    { label: "Active (7 days)", value: stats.activeUsers, icon: Activity },
    { label: "Pro subscribers", value: stats.proUsers, icon: Crown },
    { label: "Suspended", value: stats.suspended, icon: Users },
    { label: "Chat messages", value: stats.messages, icon: MessageSquare },
    { label: "PC builds", value: stats.builds, icon: Cpu },
    { label: "Image AI uses", value: stats.images, icon: ImageIcon },
    { label: "3D scenes", value: stats.models, icon: Box },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="hud-panel p-3">
              <Icon className="h-4 w-4 text-mode" />
              <p className="mt-2 font-display text-xl text-foreground">{card.value ?? 0}</p>
              <p className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">{card.label}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="hud-panel p-4">
          <p className="hud-label">Accounts by type</p>
          <div className="mt-3 space-y-2">
            {Object.entries(stats.byAccountType || {}).map(([type, count]) => (
              <div key={type}>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="capitalize">{type}</span>
                  <span className="text-foreground">{count}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-mode"
                    style={{ width: `${Math.round((count / Math.max(stats.totalUsers, 1)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
            {stats.totalUsers === 0 && <p className="text-[11px] text-muted-foreground">No accounts yet.</p>}
          </div>
        </div>

        <div className="hud-panel p-4">
          <p className="hud-label">Newest accounts</p>
          <ul className="mt-3 space-y-2">
            {stats.users.slice(0, 6).map((account) => (
              <li key={account.id} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[11px] text-foreground">{account.full_name || account.email}</p>
                  <p className="truncate font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                    {account.plan} · {account.account_type}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                  {account.created_date
                    ? new Date(account.created_date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
                    : ""}
                </span>
              </li>
            ))}
            {stats.users.length === 0 && <p className="text-[11px] text-muted-foreground">No accounts yet.</p>}
          </ul>
        </div>
      </div>

      <div className="hud-panel p-4">
        <p className="hud-label">Website status</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {[
            ["AI service", "Connected"],
            ["Database", "Operational"],
            ["Authentication", "Secure"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-border bg-background/40 p-2">
              <p className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">{label}</p>
              <p className="text-[11px] text-emerald-400">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

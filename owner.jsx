import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { BarChart3, Bot, ShieldCheck, Users } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { isOwner } from "@/lib/access";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/owner")({
  ssr: false,
  head: () => ({ meta: [{ title: "Owner Dashboard — JARVIS AS 2.0" }] }),
  component: OwnerLayout,
});

const TABS = [
  { to: "/owner", label: "Overview", icon: BarChart3, exact: true },
  { to: "/owner/users", label: "Users", icon: Users },
  { to: "/owner/ai", label: "AI & Platform", icon: Bot },
];

function OwnerLayout() {
  const { user, isLoadingAuth } = useAuth();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  if (isLoadingAuth) {
    return <div className="p-10 text-center text-xs text-muted-foreground">Verifying owner access…</div>;
  }

  if (!isOwner(user)) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="hud-panel max-w-sm p-6 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-destructive" />
          <p className="mt-3 font-display text-sm uppercase tracking-[0.18em] text-foreground">Restricted area</p>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            The owner dashboard is only available to the verified platform owner.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex min-h-[38px] items-center rounded-lg border border-mode/40 bg-mode/10 px-3 font-mono text-[10px] uppercase tracking-widest text-mode"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-mode/30 bg-mode/10 text-mode">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-xl tracking-[0.08em] text-foreground">Owner Dashboard</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Signed in as {user.email} · full platform control
            </p>
          </div>
        </div>

        <nav className="mt-4 flex flex-wrap gap-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.exact ? pathname === tab.to : pathname.startsWith(tab.to);
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={cn(
                  "flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 font-mono text-[10px] uppercase tracking-[0.16em] transition",
                  active
                    ? "border-mode/50 bg-mode/15 text-mode"
                    : "border-border text-muted-foreground hover:border-mode/30 hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {tab.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-4">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

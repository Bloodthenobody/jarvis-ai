import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bell, BellRing, CheckCheck, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { isOwner } from "@/lib/access";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/notifications")({
  ssr: false,
  head: () => ({ meta: [{ title: "Notifications — JARVIS AS 2.0" }] }),
  component: NotificationsPage,
});

const TYPE_STYLE = {
  system: "border-mode/30 bg-mode/10 text-mode",
  account: "border-purple-400/30 bg-purple-400/10 text-purple-300",
  billing: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  ai: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
};

function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const page = await base44.entities.Notification.list({ sort: "-created_date", limit: 60 });
    setItems(page?.items || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
    await base44.entities.Notification.update(id, { read: true });
  };

  const markAll = async () => {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    await base44.entities.Notification.updateMany({ read: false }, { $set: { read: true } });
  };

  const remove = async (id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    await base44.entities.Notification.delete(id);
  };

  const unread = items.filter((item) => !item.read).length;

  return (
    <div className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-mode/30 bg-mode/10 text-mode">
              {unread ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
            </span>
            <div>
              <h1 className="font-display text-xl tracking-[0.08em] text-foreground">Notifications</h1>
              <p className="mt-1 text-xs text-muted-foreground">
                {unread ? `${unread} unread update${unread === 1 ? "" : "s"}` : "You are all caught up."}
              </p>
            </div>
          </div>
          {unread > 0 && (
            <Button variant="outline" size="sm" onClick={markAll} className="gap-1.5">
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          )}
        </div>

        <div className="mt-4 space-y-2">
          {loading && (
            <div className="hud-panel p-6 text-center text-[11px] text-muted-foreground">Loading notifications…</div>
          )}

          {!loading && items.length === 0 && (
            <div className="hud-panel flex flex-col items-center p-10 text-center">
              <Bell className="h-8 w-8 text-mode/50" />
              <p className="mt-3 font-display text-sm uppercase tracking-[0.18em] text-foreground">No notifications</p>
              <p className="mt-2 max-w-sm text-[11px] leading-relaxed text-muted-foreground">
                Plan changes, platform announcements and account updates land here.
              </p>
            </div>
          )}

          {items.map((item) => (
            <div
              key={item.id}
              className={cn(
                "rounded-xl border p-3 transition",
                item.read ? "border-border bg-card/40" : "border-mode/40 bg-mode/5",
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "mt-0.5 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest",
                    TYPE_STYLE[item.type] || TYPE_STYLE.system,
                  )}
                >
                  {item.type || "system"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-foreground">{item.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{item.body}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                      {item.created_date
                        ? new Date(item.created_date).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })
                        : ""}
                    </span>
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => markRead(item.id)}
                        className="font-mono text-[9px] uppercase tracking-widest text-mode hover:underline"
                      >
                        Mark read
                      </button>
                    )}
                    {isOwner(user) && (
                      <button
                        type="button"
                        onClick={() => remove(item.id)}
                        className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-widest text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Box, Cpu, Image as ImageIcon, Loader2, MessageSquare, Scale, Search as SearchIcon } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authed/search")({
  ssr: false,
  head: () => ({ meta: [{ title: "Search — JARVIS AS 2.0" }] }),
  component: SearchPage,
});

const matches = (text, term) => String(text || "").toLowerCase().includes(term);

function SearchPage() {
  const [term, setTerm] = useState("");
  const [groups, setGroups] = useState(null);
  const [loading, setLoading] = useState(false);

  const run = async (event) => {
    event?.preventDefault();
    const query = term.trim().toLowerCase();
    if (!query) return;
    setLoading(true);
    try {
      const [threads, messages, builds, items, images, models] = await Promise.all([
        base44.entities.ChatThread.list({ sort: "-updated_date", limit: 100 }),
        base44.entities.ChatMessage.list({ sort: "-created_date", limit: 200 }),
        base44.entities.PcBuild.list({ sort: "-created_date", limit: 100 }),
        base44.entities.ComparisonItem.list({ limit: 100 }),
        base44.entities.ImageAsset.list({ sort: "-created_date", limit: 100 }),
        base44.entities.Model3D.list({ sort: "-created_date", limit: 100 }),
      ]);
      const t = threads?.items || [];
      const m = messages?.items || [];
      const b = builds?.items || [];
      const c = items?.items || [];
      const i = images?.items || [];
      const d = models?.items || [];

      setGroups([
        {
          label: "Conversations",
          icon: MessageSquare,
          to: "/chat",
          rows: t.filter((row) => matches(row.title, query) || matches(row.last_message_preview, query)).slice(0, 8).map((row) => ({
            id: row.id,
            title: row.title,
            snippet: row.last_message_preview || row.mode,
          })),
        },
        {
          label: "Messages",
          icon: MessageSquare,
          to: "/chat",
          rows: m.filter((row) => matches(row.content, query)).slice(0, 8).map((row) => ({
            id: row.id,
            title: row.role === "user" ? "You" : "AI",
            snippet: String(row.content).slice(0, 180),
          })),
        },
        {
          label: "PC builds",
          icon: Cpu,
          to: "/builder",
          rows: b.filter((row) => matches(row.title, query) || matches(row.summary, query)).slice(0, 8).map((row) => ({
            id: row.id,
            title: row.title,
            snippet: `€${Number(row.total || 0).toLocaleString("en-IE")} · ${row.games?.join(", ") || "gaming"}`,
          })),
        },
        {
          label: "Comparison products",
          icon: Scale,
          to: "/compare",
          rows: c.filter((row) => matches(row.name, query) || matches(row.brand, query)).slice(0, 8).map((row) => ({
            id: row.id,
            title: row.name,
            snippet: `${row.category} · €${Number(row.price || 0).toLocaleString("en-IE")}`,
          })),
        },
        {
          label: "Images",
          icon: ImageIcon,
          to: "/images",
          rows: i.filter((row) => matches(row.prompt, query) || matches(row.analysis, query)).slice(0, 8).map((row) => ({
            id: row.id,
            title: row.kind === "generation" ? "Generated image" : "Image analysis",
            snippet: String(row.prompt || row.analysis || "").slice(0, 160),
          })),
        },
        {
          label: "3D scenes",
          icon: Box,
          to: "/models",
          rows: d.filter((row) => matches(row.title, query) || matches(row.prompt, query)).slice(0, 8).map((row) => ({
            id: row.id,
            title: row.title,
            snippet: row.description || row.prompt,
          })),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const total = groups ? groups.reduce((sum, group) => sum + group.rows.length, 0) : 0;

  return (
    <div className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-mode/30 bg-mode/10 text-mode">
            <SearchIcon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-xl tracking-[0.08em] text-foreground">Search</h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Search every conversation, build, product, image and 3D scene in your workspace.
            </p>
          </div>
        </div>

        <form onSubmit={run} className="mt-4 flex gap-2">
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search your workspace…"
            className="bg-card/60"
          />
          <Button type="submit" disabled={loading || !term.trim()} className="gap-1.5">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <SearchIcon className="h-4 w-4" />}
            Search
          </Button>
        </form>

        {groups && (
          <div className="mt-5 space-y-4">
            <p className="hud-label">
              {total} result{total === 1 ? "" : "s"} for "{term.trim()}"
            </p>
            {total === 0 && (
              <div className="hud-panel p-8 text-center text-[11px] text-muted-foreground">
                Nothing matched. Try a shorter term like "GPU" or "Minecraft".
              </div>
            )}
            {groups
              .filter((group) => group.rows.length > 0)
              .map((group) => {
                const Icon = group.icon;
                return (
                  <div key={group.label} className="hud-panel overflow-hidden">
                    <div className="flex items-center gap-2 border-b border-border px-3 py-2">
                      <Icon className="h-3.5 w-3.5 text-mode" />
                      <p className="hud-label">{group.label}</p>
                      <Link to={group.to} className="ml-auto font-mono text-[10px] uppercase tracking-widest text-mode">
                        Open
                      </Link>
                    </div>
                    <ul className="divide-y divide-border">
                      {group.rows.map((row) => (
                        <li key={row.id}>
                          <Link to={group.to} className="block px-3 py-2 transition hover:bg-mode/5">
                            <p className="truncate text-xs text-foreground">{row.title}</p>
                            <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                              {row.snippet}
                            </p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </div>
  );
}

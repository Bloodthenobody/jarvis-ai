import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Plus, Scale, Sparkles, Trash2, TriangleAlert, Trophy } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { compareItems } from "@/lib/server-fns";
import { useMode } from "@/lib/mode";
import { useLanguage } from "@/lib/i18n";
import CompareTable from "@/components/compare/CompareTable";
import ItemDialog, { CATEGORIES } from "@/components/compare/ItemDialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/compare")({
  ssr: false,
  head: () => ({ meta: [{ title: "Technology Comparison — JARVIS AS 2.0" }] }),
  component: ComparePage,
});

function ComparePage() {
  const { mode } = useMode();
  const { language } = useLanguage();
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [verdict, setVerdict] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const page = await base44.entities.ComparisonItem.list({ sort: "-created_date", limit: 100 });
    setItems(page?.items || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addItem = async (data) => {
    await base44.entities.ComparisonItem.create(data);
    setDialogOpen(false);
    await load();
  };

  const removeItem = async (id) => {
    await base44.entities.ComparisonItem.delete(id);
    setSelected((prev) => prev.filter((item) => item !== id));
    setVerdict(null);
    load();
  };

  const toggle = (id) => {
    setVerdict(null);
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : prev.length >= 4 ? prev : [...prev, id],
    );
  };

  const chosen = items.filter((item) => selected.includes(item.id));

  const askAi = async () => {
    setThinking(true);
    setError("");
    try {
      const result = await compareItems({
        data: {
          items: chosen.map((item) => ({
            name: item.name,
            category: item.category,
            price: Number(item.price) || 0,
            currency: item.currency || "EUR",
            specs: item.specs || [],
          })),
          mode,
          language,
        },
      });
      setVerdict(result);
    } catch (err) {
      setError(err?.message || "The AI could not compare these products.");
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-mode/30 bg-mode/10 text-mode">
              <Scale className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl tracking-[0.08em] text-foreground">Technology Comparison</h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                Line up PCs, components, setups and accessories. Differences are highlighted, the lowest price is
                marked, and the AI gives a verdict.
              </p>
            </div>
          </div>
          <Button onClick={() => setDialogOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Add product
          </Button>
        </div>

        {items.length === 0 && (
          <div className="hud-panel mt-5 flex flex-col items-center p-10 text-center">
            <Scale className="h-8 w-8 text-mode/60" />
            <p className="mt-3 font-display text-sm uppercase tracking-[0.18em] text-foreground">Nothing to compare yet</p>
            <p className="mt-2 max-w-sm text-[11px] leading-relaxed text-muted-foreground">
              Add two products with their specs and prices. Then select them to see a side-by-side matrix.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => setDialogOpen(true)}>
              Add your first product
            </Button>
          </div>
        )}

        {items.length > 0 && (
          <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const active = selected.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={cn(
                    "rounded-xl border p-3 transition",
                    active ? "border-mode/60 bg-mode/10" : "border-border bg-card/50 hover:border-mode/30",
                  )}
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggle(item.id)}
                      className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--mode-accent))]"
                      aria-label={`Compare ${item.name}`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[10px] uppercase tracking-widest text-mode">
                        {CATEGORIES.find((category) => category.value === item.category)?.label || item.category}
                      </p>
                      <p className="truncate text-sm text-foreground">{item.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.brand ? `${item.brand} · ` : ""}
                        {Number(item.price) > 0 ? `€${Number(item.price).toLocaleString("en-IE")}` : "no price"}
                      </p>
                      {(item.specs || []).length > 0 && (
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                          {item.specs.map((spec) => `${spec.key}: ${spec.value}`).join(" · ")}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => removeItem(item.id)}
                      aria-label="Delete product"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {chosen.length >= 2 && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="hud-label">Comparing {chosen.length} products</p>
              <Button onClick={askAi} disabled={thinking} variant="outline" className="gap-1.5">
                {thinking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {thinking ? "Analysing…" : "Ask AI for a verdict"}
              </Button>
            </div>
            <CompareTable items={chosen} />

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-[11px] text-destructive">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
              </div>
            )}

            {verdict && (
              <div className="hud-panel hud-bracket space-y-3 p-4">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-mode" />
                  <p className="font-display text-[11px] uppercase tracking-[0.18em] text-mode">
                    Winner: {verdict.winner}
                  </p>
                </div>
                <p className="text-xs leading-relaxed text-foreground">{verdict.verdict}</p>
                <ul className="space-y-1.5">
                  {(verdict.reasons || []).map((reason, index) => (
                    <li key={index} className="flex gap-2 text-[11px] leading-relaxed text-muted-foreground">
                      <span className="text-mode">▸</span> {reason}
                    </li>
                  ))}
                </ul>
                {(verdict.best_for || []).length > 0 && (
                  <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-2">
                    {verdict.best_for.map((entry, index) => (
                      <div key={index} className="rounded-lg border border-border bg-background/40 p-2">
                        <p className="text-[11px] text-foreground">{entry.name}</p>
                        <p className="text-[11px] text-muted-foreground">{entry.use_case}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {items.length > 0 && chosen.length < 2 && (
          <p className="mt-4 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Select at least two products to compare
          </p>
        )}
      </div>

      <ItemDialog open={dialogOpen} onOpenChange={setDialogOpen} onSave={addItem} />
    </div>
  );
}

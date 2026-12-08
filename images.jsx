import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useMode } from "@/lib/mode";
import { imageLimit, isPro } from "@/lib/access";
import GeneratePanel from "@/components/images/GeneratePanel";
import AnalyzePanel from "@/components/images/AnalyzePanel";
import Gallery from "@/components/images/Gallery";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authed/images")({
  ssr: false,
  head: () => ({ meta: [{ title: "Image AI — JARVIS AS 2.0" }] }),
  component: ImagesPage,
});

function ImagesPage() {
  const { user } = useAuth();
  const { mode } = useMode();
  const [assets, setAssets] = useState([]);
  const [used, setUsed] = useState(0);

  const load = useCallback(async () => {
    const page = await base44.entities.ImageAsset.list({ sort: "-created_date", limit: 40 });
    setAssets(page?.items || []);
    const total = await base44.entities.ImageAsset.count({});
    setUsed(total || 0);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (id) => {
    await base44.entities.ImageAsset.delete(id);
    load();
  };

  const limit = imageLimit(user);
  const pro = isPro(user);
  const remaining = pro ? "Unlimited" : `${Math.max(0, limit - used)} of ${limit} left`;
  const blocked = !pro && used >= limit;

  return (
    <div className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-mode/30 bg-mode/10 text-mode">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl tracking-[0.08em] text-foreground">Image AI</h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
              Generate concept art and build visuals, or let the AI read a screenshot and explain what it sees.
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-mode/30 bg-mode/10 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-mode">
            {remaining}
          </span>
        </div>

        {blocked && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
            <p className="text-[11px] text-amber-100/80">
              You have used all {limit} free image AI uses. Pro unlocks unlimited generation and analysis.
            </p>
            <Link
              to="/settings"
              className="rounded-lg border border-mode/40 bg-mode/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-mode"
            >
              Upgrade
            </Link>
          </div>
        )}

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <Tabs defaultValue="generate" className="hud-panel p-3">
            <TabsList className="mb-3 w-full">
              <TabsTrigger value="generate" className="flex-1">
                Generate
              </TabsTrigger>
              <TabsTrigger value="analyse" className="flex-1">
                Analyse
              </TabsTrigger>
            </TabsList>
            <TabsContent value="generate">
              <GeneratePanel onGenerated={load} disabled={blocked} limitLabel={remaining} />
            </TabsContent>
            <TabsContent value="analyse">
              <AnalyzePanel onAnalysed={load} disabled={blocked} limitLabel={remaining} />
            </TabsContent>
          </Tabs>

          <div className="space-y-4">
            <div className="hud-panel p-4">
              <p className="hud-label">Usage</p>
              <p className="mt-2 font-display text-2xl text-mode">{pro ? "∞" : used}</p>
              <p className="text-[11px] text-muted-foreground">
                {pro ? "Unlimited on your plan" : `of ${limit} free uses`}
              </p>
              <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                {mode === "ultron"
                  ? "ULTRON analyses for flaws: composition, lighting, hardware mistakes."
                  : "JARVIS describes what it sees and suggests how to improve it."}
              </p>
            </div>
            <Gallery assets={assets} onDelete={remove} />
          </div>
        </div>
      </div>
    </div>
  );
}

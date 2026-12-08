import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Cpu, TriangleAlert } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { generatePcBuild } from "@/lib/server-fns";
import { useMode } from "@/lib/mode";
import { useLanguage } from "@/lib/i18n";
import BuildForm from "@/components/builder/BuildForm";
import BuildResult from "@/components/builder/BuildResult";
import SavedBuilds from "@/components/builder/SavedBuilds";

export const Route = createFileRoute("/_authed/builder")({
  ssr: false,
  head: () => ({ meta: [{ title: "AI Gaming PC Builder — JARVIS AS 2.0" }] }),
  component: BuilderPage,
});

function BuilderPage() {
  const { mode } = useMode();
  const { language } = useLanguage();
  const [budget, setBudget] = useState(900);
  const [games, setGames] = useState(["Minecraft Java Edition", "GTA V"]);
  const [notes, setNotes] = useState("");
  const [build, setBuild] = useState(null);
  const [saved, setSaved] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const loadSaved = useCallback(async () => {
    const page = await base44.entities.PcBuild.list({ sort: "-created_date", limit: 30 });
    setSaved(page?.items || []);
  }, []);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const generate = async () => {
    setError("");
    setGenerating(true);
    try {
      const result = await generatePcBuild({
        data: { budget: Number(budget), currency: "EUR", games, notes: notes.trim() || undefined, mode, language },
      });
      const record = await base44.entities.PcBuild.create({
        ...result,
        budget: Number(budget),
        currency: "EUR",
        games,
        mode,
      });
      setBuild({ ...result, id: record.id });
      loadSaved();
    } catch (err) {
      setError(err?.message || "The AI could not design a build. Try again.");
    } finally {
      setGenerating(false);
    }
  };

  const updateComponent = async (index, patch) => {
    const components = build.components.map((component, i) =>
      i === index ? { ...component, ...patch, price: Number(patch.price) || 0 } : component,
    );
    const total = components.reduce((sum, component) => sum + (Number(component.price) || 0), 0);
    setBuild({ ...build, components, total });
    if (build.id) {
      await base44.entities.PcBuild.update(build.id, { components, total });
      loadSaved();
    }
  };

  const deleteBuild = async (id) => {
    await base44.entities.PcBuild.delete(id);
    if (build?.id === id) setBuild(null);
    loadSaved();
  };

  return (
    <div className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-mode/30 bg-mode/10 text-mode">
            <Cpu className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-xl tracking-[0.08em] text-foreground">AI Gaming PC Builder</h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
              Set a budget, pick your games, and get a complete parts list with plain-language explanations,
              compatibility checks and expected FPS. First build? You can swap any part afterwards.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[330px_1fr]">
          <div className="space-y-4">
            <BuildForm
              budget={budget}
              setBudget={setBudget}
              games={games}
              setGames={setGames}
              notes={notes}
              setNotes={setNotes}
              onGenerate={generate}
              generating={generating}
            />
            <SavedBuilds builds={saved} onOpen={setBuild} onDelete={deleteBuild} />
          </div>

          <div className="min-w-0 space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-[11px] text-destructive">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
              </div>
            )}

            {!build && !generating && (
              <div className="hud-panel flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
                <Cpu className="h-8 w-8 text-mode/60" />
                <p className="mt-3 font-display text-sm uppercase tracking-[0.18em] text-foreground">
                  No build loaded
                </p>
                <p className="mt-2 max-w-sm text-[11px] leading-relaxed text-muted-foreground">
                  Choose a budget and press "Build my PC". The AI picks every part, explains why, and flags
                  anything that would not fit together.
                </p>
              </div>
            )}

            {generating && (
              <div className="hud-panel flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
                <div className="h-10 w-10 animate-reactor-pulse rounded-full border-2 border-mode/40 border-t-mode" />
                <p className="mt-4 font-display text-[11px] uppercase tracking-[0.2em] text-mode">
                  Selecting compatible parts…
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">Checking wattage, sockets and clearances</p>
              </div>
            )}

            {build && !generating && (
              <BuildResult build={build} budget={Number(budget)} onUpdateComponent={updateComponent} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

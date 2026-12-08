import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Box, Crown, Loader2, Lock, TriangleAlert, Wand2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { generateModel3D } from "@/lib/server-fns";
import { useAuth } from "@/lib/AuthContext";
import { useMode } from "@/lib/mode";
import { canUse3D, isPro } from "@/lib/access";
import SceneViewer from "@/components/models/SceneViewer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/models")({
  ssr: false,
  head: () => ({ meta: [{ title: "3D Model Studio — JARVIS AS 2.0" }] }),
  component: ModelsPage,
});

const IDEAS = ["A gaming PC tower with glowing fans", "An arc reactor core", "A sci-fi desk setup with monitor"];

function ModelsPage() {
  const { user } = useAuth();
  const { mode } = useMode();
  const allowed = canUse3D(user);
  const [prompt, setPrompt] = useState("");
  const [models, setModels] = useState([]);
  const [active, setActive] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const page = await base44.entities.Model3D.list({ sort: "-created_date", limit: 30 });
    const items = page?.items || [];
    setModels(items);
    setActive((current) => current || items[0] || null);
  }, []);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  const generate = async () => {
    if (!prompt.trim() || generating) return;
    setGenerating(true);
    setError("");
    try {
      const result = await generateModel3D({ data: { prompt: prompt.trim(), mode } });
      setActive(result.record);
      await load();
    } catch (err) {
      setError(err?.message || "The 3D model could not be generated.");
    } finally {
      setGenerating(false);
    }
  };

  if (!allowed) {
    return (
      <div className="min-h-screen px-4 py-10 md:px-8">
        <div className="mx-auto max-w-xl">
          <div className="hud-panel hud-bracket p-6 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-mode/40 bg-mode/10 text-mode">
              <Lock className="h-6 w-6" />
            </span>
            <h1 className="mt-4 font-display text-lg tracking-[0.1em] text-foreground">3D Model Studio</h1>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              The 3D studio is a Pro feature. Describe an object and the AI builds a real, orbitable 3D scene you
              can inspect and export.
            </p>
            <div className="mt-4 grid gap-2 text-left">
              {["Unlimited 3D scene generation", "Live orbit, zoom and snapshot", "Export scenes as JSON or PNG"].map(
                (item) => (
                  <p key={item} className="flex items-center gap-2 text-[11px] text-foreground/80">
                    <Crown className="h-3 w-3 text-mode" /> {item}
                  </p>
                ),
              )}
            </div>
            <Button asChild className="mt-5 w-full">
              <Link to="/settings">Upgrade to Pro · €5 / month</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-mode/30 bg-mode/10 text-mode">
            <Box className="h-5 w-5" />
          </span>
          <div>
            <h1 className="flex items-center gap-2 font-display text-xl tracking-[0.08em] text-foreground">
              3D Model Studio
              {isPro(user) && <Crown className="h-3.5 w-3.5 text-mode" />}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
              Describe an object and the AI assembles a 3D scene from primitives. Drag to orbit, scroll to zoom,
              then export a snapshot.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[320px_1fr]">
          <div className="space-y-3">
            <div className="hud-panel space-y-3 p-4">
              <p className="hud-label">Scene prompt</p>
              <Input
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                maxLength={600}
                placeholder="A gaming PC tower with glowing fans"
                className="bg-background/60 text-xs"
              />
              <div className="flex flex-wrap gap-1.5">
                {IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setPrompt(idea)}
                    className="rounded-full border border-border px-2.5 py-1 text-[10px] text-muted-foreground transition hover:border-mode/40 hover:text-foreground"
                  >
                    {idea}
                  </button>
                ))}
              </div>
              <Button onClick={generate} disabled={generating || !prompt.trim()} className="w-full gap-2">
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                {generating ? "Modelling…" : "Generate 3D scene"}
              </Button>
            </div>

            {models.length > 0 && (
              <div className="hud-panel overflow-hidden">
                <p className="hud-label border-b border-border px-3 py-2">Your scenes</p>
                <ul className="max-h-64 divide-y divide-border overflow-y-auto">
                  {models.map((model) => (
                    <li key={model.id}>
                      <button
                        type="button"
                        onClick={() => setActive(model)}
                        className={cn(
                          "block w-full px-3 py-2 text-left text-xs transition hover:bg-mode/10",
                          active?.id === model.id ? "bg-mode/10 text-foreground" : "text-muted-foreground",
                        )}
                      >
                        <span className="block truncate">{model.title}</span>
                        <span className="block font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                          {model.scene?.objects?.length || 0} parts · {model.mode}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-3">
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-[11px] text-destructive">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
              </div>
            )}

            {active?.scene ? (
              <>
                <SceneViewer scene={active.scene} />
                <div className="hud-panel p-3">
                  <p className="font-display text-sm text-foreground">{active.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{active.description}</p>
                  {active.palette?.length > 0 && (
                    <div className="mt-2 flex gap-1.5">
                      {active.palette.map((color, index) => (
                        <span
                          key={`${color}-${index}`}
                          className="h-4 w-4 rounded-full border border-border"
                          style={{ background: color }}
                          title={color}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="hud-panel flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
                {generating ? (
                  <>
                    <div className="h-10 w-10 animate-reactor-pulse rounded-full border-2 border-mode/40 border-t-mode" />
                    <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-mode">
                      Assembling geometry
                    </p>
                  </>
                ) : (
                  <>
                    <Box className="h-9 w-9 text-mode/50" />
                    <p className="mt-3 font-display text-sm uppercase tracking-[0.18em] text-foreground">
                      Studio idle
                    </p>
                    <p className="mt-2 max-w-sm text-[11px] leading-relaxed text-muted-foreground">
                      Describe an object on the left to build your first 3D scene.
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

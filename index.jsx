import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Activity, ArrowRight, Box, Cpu, Gauge, MessageSquare, Scale, Send, Sparkles, Zap } from "lucide-react";
import { toast } from "sonner";
import ArcReactor from "@/components/shell/ArcReactor";
import ModeToggle from "@/components/shell/ModeToggle";
import { PERSONAS, useMode } from "@/lib/mode";
import { useLanguage } from "@/lib/i18n";
import { useAuth } from "@/lib/AuthContext";
import { planName } from "@/lib/access";

export const Route = createFileRoute("/_authed/")({
  ssr: false,
  head: () => ({ meta: [{ title: "JARVIS AS 2.0 — Command Deck" }] }),
  component: HomePage,
});

const QUICK_ACTIONS = [
  { to: "/chat", icon: MessageSquare, title: "New chat", desc: "Talk to your AI persona" },
  { to: "/builder", icon: Cpu, title: "PC builder", desc: "Build a rig to your budget" },
  { to: "/compare", icon: Scale, title: "Spec matrix", desc: "Compare hardware head to head" },
  { to: "/images", icon: Sparkles, title: "Vision lab", desc: "Generate and analyse images" },
];

const UPGRADES = [
  { icon: MessageSquare, title: "Unlimited chat spaces", desc: "Go beyond the 5 free custom spaces" },
  { icon: Sparkles, title: "Unlimited image AI", desc: "Endless generation and analysis" },
  { icon: Box, title: "3D model studio", desc: "Generate primitive 3D scenes" },
  { icon: Zap, title: "Priority AI responses", desc: "Faster answers from the gateway" },
];

export default function HomePage() {
  const { mode, setMode } = useMode();
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const persona = PERSONAS[mode];
  const firstName = (user?.full_name || "").split(" ")[0];

  const submit = (event) => {
    event.preventDefault();
    const value = prompt.trim();
    if (!value) return;
    const lower = value.toLowerCase();
    if (lower === "jarvis" || lower === "ultron") {
      setMode(lower);
      setPrompt("");
      toast(`${PERSONAS[lower].name} mode engaged`);
      return;
    }
    window.sessionStorage.setItem("jarvis-draft", value);
    navigate({ to: "/chat" });
  };

  return (
    <div className="hud-grid min-h-screen">
      <div className="mx-auto w-full max-w-6xl animate-fade-up px-4 py-6 md:px-8 md:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-mode/20 bg-card/50 px-4 py-3 backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
            <span className="hud-label">{t("home.status", "System online")}</span>
            <span className="hidden text-muted-foreground/40 sm:inline">/</span>
            <span className="hidden font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground sm:inline">
              {t("home.persona", "Persona")} // {persona.name}
            </span>
          </div>
          <ModeToggle />
        </div>

        <section className="relative mt-6 overflow-hidden rounded-2xl border border-mode/25 bg-gradient-to-b from-mode/10 via-card/50 to-background px-5 py-10 text-center md:py-14">
          <div className="pointer-events-none absolute inset-0 hud-grid opacity-40" />
          <div className="relative flex flex-col items-center">
            <ArcReactor size={124} letter={persona.letter} />
            {firstName && (
              <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
                Welcome back, {firstName}
              </p>
            )}
            <h1 className="mt-2 font-display text-3xl font-bold tracking-[0.14em] text-foreground md:text-5xl">
              JARVIS AS 2.0
            </h1>
            <p className="mt-2 font-display text-[11px] uppercase tracking-[0.3em] text-mode">{persona.tagline}</p>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
              {t("home.subtitle", "Your personal AI operating system for gaming, hardware and creation.")}
            </p>

            <form onSubmit={submit} className="mt-7 w-full max-w-2xl">
              <div className="flex items-end gap-2 rounded-xl border border-mode/35 bg-background/80 p-2 shadow-[0_0_30px_hsl(var(--mode-glow)/0.12)] focus-within:border-mode/70">
                <textarea
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) submit(event);
                  }}
                  rows={1}
                  placeholder={t("home.placeholder", "Give JARVIS a command…")}
                  className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-mode text-background transition hover:brightness-110 disabled:opacity-40"
                  disabled={!prompt.trim()}
                  aria-label={t("common.send", "Send")}
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                {mode === "jarvis" ? "JARVIS will answer calmly and thoroughly" : "ULTRON will answer bluntly and analytically"}
              </p>
            </form>
          </div>
        </section>

        <section className="mt-6">
          <div className="flex items-center justify-between">
            <p className="hud-label">{t("home.quickActions", "Quick actions")}</p>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              {planName(user)}
            </span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.to}
                  to={action.to}
                  className="group hud-bracket rounded-xl border border-mode/20 bg-card/60 p-4 transition hover:border-mode/50 hover:bg-mode/10"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-mode/30 bg-mode/10 text-mode">
                    <Icon className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <p className="mt-3 flex items-center gap-1 text-sm font-medium text-foreground">
                    {action.title}
                    <ArrowRight className="h-3 w-3 -translate-x-1 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{action.desc}</p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={Activity} label={t("home.mode", "Active mode")} value={persona.name} />
          <Stat icon={Zap} label={t("home.model", "AI model")} value="Base44 gateway" />
          <Stat icon={Gauge} label={t("home.plan", "Subscription")} value={planName(user)} />
          <Stat icon={Box} label="3D studio" value={mode === "ultron" ? "Armed" : "Ready"} />
        </section>

        <section className="mt-6">
          <div className="flex items-center justify-between">
            <p className="hud-label">Available upgrades</p>
            <Link
              to="/settings"
              className="font-mono text-[10px] uppercase tracking-[0.2em] text-mode hover:underline"
            >
              Manage plan
            </Link>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {UPGRADES.map((u) => {
              const Icon = u.icon;
              return (
                <div
                  key={u.title}
                  className="hud-bracket rounded-xl border border-mode/20 bg-card/60 p-4"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-mode/30 bg-mode/10 text-mode">
                    <Icon className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <p className="mt-3 text-sm font-medium text-foreground">{u.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{u.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card/40 px-4 py-3">
      <Icon className="h-4 w-4 text-mode" strokeWidth={1.8} />
      <div className="min-w-0">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        <p className="truncate text-sm text-foreground">{value}</p>
      </div>
    </div>
  );
}

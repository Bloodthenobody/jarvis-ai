import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Crown, Languages, Loader2, LogOut, ShieldCheck, Sparkles, User } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { requestProUpgrade } from "@/lib/server-fns";
import { useAuth } from "@/lib/AuthContext";
import { useMode, PERSONAS } from "@/lib/mode";
import { useLanguage, LANGUAGES } from "@/lib/i18n";
import { ACCOUNT_TYPES, PLANS, isOwner, isPro, planName } from "@/lib/access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/settings")({
  ssr: false,
  head: () => ({ meta: [{ title: "Settings — JARVIS AS 2.0" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user, refresh, logout } = useAuth();
  const { mode, setMode } = useMode();
  const { language, setLanguage } = useLanguage();
  const [fullName, setFullName] = useState("");
  const [accountType, setAccountType] = useState("personal");
  const [verbosity, setVerbosity] = useState("balanced");
  const [notify, setNotify] = useState(true);
  const [saving, setSaving] = useState(false);
  const [upgrading, setUpgrading] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || "");
    setAccountType(user.account_type || "personal");
    setVerbosity(user.ai_verbosity || "balanced");
    setNotify(user.notifications_enabled !== false);
    if (user.preferred_language && user.preferred_language !== language) setLanguage(user.preferred_language);
  }, [user, language, setLanguage]);

  const saveProfile = async () => {
    setSaving(true);
    try {
      await base44.auth.updateMe({
        full_name: fullName.trim(),
        account_type: accountType,
        ai_verbosity: verbosity,
        notifications_enabled: notify,
      });
      await refresh();
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err?.message || "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const requestUpgrade = async () => {
    setUpgrading(true);
    try {
      await requestProUpgrade({ data: {} });
      await refresh();
      toast.success("Request sent. The owner will activate Pro on your account.");
    } catch (err) {
      toast.error(err?.message || "Could not send the request.");
    } finally {
      setUpgrading(false);
    }
  };

  const plan = PLANS[isPro(user) ? "pro" : "free"];
  const pending = user?.subscription_status === "pending";

  return (
    <div className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-mode/30 bg-mode/10 text-mode">
            <User className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-xl tracking-[0.08em] text-foreground">Settings</h1>
            <p className="mt-1 text-xs text-muted-foreground">Profile, language, AI preferences and your plan.</p>
          </div>
        </div>

        <section className="hud-panel space-y-3 p-4">
          <p className="hud-label">Profile</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="fullName" className="text-[11px] text-muted-foreground">
                Display name
              </Label>
              <Input id="fullName" value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-1 bg-background/60" />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground">Email</Label>
              <Input value={user?.email || ""} readOnly disabled className="mt-1 bg-background/40" />
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground">Account type</Label>
              <Select value={accountType} onValueChange={setAccountType}>
                <SelectTrigger className="mt-1 bg-background/60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(ACCOUNT_TYPES).map((type) => (
                    <SelectItem key={type.key} value={type.key}>
                      {type.label} · up to {type.profiles} profiles
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground">Role</Label>
              <Input value={isOwner(user) ? "Owner / Super Admin" : user?.role || "user"} readOnly disabled className="mt-1 bg-background/40" />
            </div>
          </div>
          <Button onClick={saveProfile} disabled={saving} className="gap-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save profile
          </Button>
        </section>

        <section className="hud-panel space-y-3 p-4">
          <p className="hud-label">Language</p>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((option) => (
              <button
                key={option.code}
                type="button"
                onClick={() => setLanguage(option.code)}
                className={cn(
                  "flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs transition",
                  language === option.code
                    ? "border-mode/60 bg-mode/15 text-mode"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                <Languages className="h-3.5 w-3.5" /> {option.label}
                {language === option.code && <Check className="h-3 w-3" />}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            The AI always replies in the language you write in. More languages are prepared for later.
          </p>
        </section>

        <section className="hud-panel space-y-3 p-4">
          <p className="hud-label">AI preferences</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.values(PERSONAS).map((persona) => (
              <button
                key={persona.key}
                type="button"
                onClick={() => setMode(persona.key)}
                className={cn(
                  "rounded-xl border p-3 text-left transition",
                  mode === persona.key ? "border-mode/60 bg-mode/10" : "border-border hover:border-mode/30",
                )}
              >
                <p className="font-display text-[11px] uppercase tracking-[0.18em] text-foreground">{persona.name}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{persona.tagline}</p>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-[11px] text-muted-foreground">Answer length</Label>
              <Select value={verbosity} onValueChange={setVerbosity}>
                <SelectTrigger className="mt-1 bg-background/60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="concise">Concise</SelectItem>
                  <SelectItem value="balanced">Balanced</SelectItem>
                  <SelectItem value="detailed">Detailed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
              <span className="text-[11px] text-muted-foreground">Notifications</span>
              <Switch checked={notify} onCheckedChange={setNotify} />
            </div>
          </div>
        </section>

        <section className="hud-panel space-y-3 p-4">
          <div className="flex items-center justify-between">
            <p className="hud-label">Subscription</p>
            <span className="rounded-full border border-mode/30 bg-mode/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-mode">
              {planName(user)}
            </span>
          </div>
          <div className="rounded-xl border border-border bg-background/40 p-3">
            <p className="flex items-center gap-2 font-display text-sm text-foreground">
              {isPro(user) ? <Crown className="h-4 w-4 text-mode" /> : <Sparkles className="h-4 w-4 text-mode" />}
              {plan.name} · {plan.price} {plan.cadence}
              {plan.priceUsd && <span className="text-[11px] text-muted-foreground">({plan.priceUsd})</span>}
            </p>
            <ul className="mt-2 space-y-1">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Check className="h-3 w-3 text-mode" /> {feature}
                </li>
              ))}
            </ul>
          </div>
          {!isPro(user) && (
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={requestUpgrade} disabled={upgrading || pending} className="gap-2">
                {upgrading && <Loader2 className="h-4 w-4 animate-spin" />}
                {pending ? "Upgrade requested" : "Request Pro · €5 / month"}
              </Button>
              <p className="text-[11px] text-muted-foreground">
                {pending
                  ? "Your request is waiting for the owner to activate Pro."
                  : "Payments are not enabled yet: the owner activates Pro manually."}
              </p>
            </div>
          )}
          {isOwner(user) && (
            <p className="text-[11px] text-muted-foreground">
              You are the owner: every feature is unlocked automatically, on every plan.
            </p>
          )}
        </section>

        <section className="hud-panel space-y-3 p-4">
          <p className="hud-label">Security</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="gap-2">
              <Link to="/mfa">
                <ShieldCheck className="h-4 w-4" /> Two-factor authentication
              </Link>
            </Button>
            <Button variant="outline" onClick={() => logout()} className="gap-2">
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Sessions are protected by the platform. Forgot your password? Sign out and use "Forgot password" on the
            sign-in screen.
          </p>
        </section>
      </div>
    </div>
  );
}

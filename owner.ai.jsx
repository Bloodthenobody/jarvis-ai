import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Megaphone, Save } from "lucide-react";
import { toast } from "sonner";
import { getPlatformSettings, ownerBroadcast, savePlatformSettings } from "@/lib/server-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authed/owner/ai")({
  ssr: false,
  component: OwnerAiPage,
});

function OwnerAiPage() {
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [broadcast, setBroadcast] = useState({ title: "", body: "", type: "system" });
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await getPlatformSettings({});
      setSettings(data);
    } catch (err) {
      toast.error(err?.message || "Could not load platform settings.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (key, value) => setSettings((prev) => ({ ...prev, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      await savePlatformSettings({
        data: {
          default_mode: settings.default_mode,
          default_language: settings.default_language,
          ai_model: settings.ai_model,
          ai_style_note: settings.ai_style_note,
          maintenance_mode: !!settings.maintenance_mode,
          announcement: settings.announcement,
          free_image_limit: Number(settings.free_image_limit),
          free_custom_spaces: Number(settings.free_custom_spaces),
          pro_price_eur: Number(settings.pro_price_eur),
          signups_open: !!settings.signups_open,
        },
      });
      toast.success("Platform settings saved");
    } catch (err) {
      toast.error(err?.message || "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  const send = async () => {
    if (!broadcast.title.trim() || !broadcast.body.trim()) return;
    setSending(true);
    try {
      const result = await ownerBroadcast({ data: broadcast });
      toast.success(`Notification sent to ${result.sent} account${result.sent === 1 ? "" : "s"}`);
      setBroadcast({ title: "", body: "", type: "system" });
    } catch (err) {
      toast.error(err?.message || "Could not send the notification.");
    } finally {
      setSending(false);
    }
  };

  if (!settings) {
    return <div className="hud-panel p-8 text-center text-[11px] text-muted-foreground">Loading configuration…</div>;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="hud-panel space-y-3 p-4">
        <p className="hud-label">AI configuration</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label className="text-[11px] text-muted-foreground">Default persona</Label>
            <Select value={settings.default_mode} onValueChange={(value) => set("default_mode", value)}>
              <SelectTrigger className="mt-1 bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="jarvis">JARVIS</SelectItem>
                <SelectItem value="ultron">ULTRON</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[11px] text-muted-foreground">Default language</Label>
            <Select value={settings.default_language} onValueChange={(value) => set("default_language", value)}>
              <SelectTrigger className="mt-1 bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="nl">Nederlands</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div>
          <Label className="text-[11px] text-muted-foreground">AI model</Label>
          <Input
            value={settings.ai_model}
            onChange={(event) => set("ai_model", event.target.value)}
            placeholder="automatic"
            className="mt-1 bg-background/60 text-xs"
          />
          <p className="mt-1 text-[10px] text-muted-foreground">
            "automatic" uses the platform default. Leave it unless you need a specific model.
          </p>
        </div>
        <div>
          <Label className="text-[11px] text-muted-foreground">Extra instruction for every AI reply</Label>
          <Textarea
            value={settings.ai_style_note || ""}
            onChange={(event) => set("ai_style_note", event.target.value)}
            rows={3}
            maxLength={800}
            placeholder="e.g. Always mention prices in euros."
            className="mt-1 resize-none bg-background/60 text-xs"
          />
        </div>
        <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
          <span className="text-[11px] text-muted-foreground">Maintenance mode</span>
          <Switch checked={!!settings.maintenance_mode} onCheckedChange={(value) => set("maintenance_mode", value)} />
        </div>
        <div>
          <Label className="text-[11px] text-muted-foreground">Announcement banner</Label>
          <Input
            value={settings.announcement || ""}
            onChange={(event) => set("announcement", event.target.value)}
            maxLength={400}
            placeholder="Shown to users when set"
            className="mt-1 bg-background/60 text-xs"
          />
        </div>
      </div>

      <div className="space-y-4">
        <div className="hud-panel space-y-3 p-4">
          <p className="hud-label">Plans & limits</p>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label className="text-[10px] text-muted-foreground">Free images</Label>
              <Input
                type="number"
                value={settings.free_image_limit}
                onChange={(event) => set("free_image_limit", event.target.value)}
                className="mt-1 bg-background/60 text-xs"
              />
            </div>
            <div>
              <Label className="text-[10px] text-muted-foreground">Free spaces</Label>
              <Input
                type="number"
                value={settings.free_custom_spaces}
                onChange={(event) => set("free_custom_spaces", event.target.value)}
                className="mt-1 bg-background/60 text-xs"
              />
            </div>
            <div>
              <Label className="text-[10px] text-muted-foreground">Pro price €</Label>
              <Input
                type="number"
                value={settings.pro_price_eur}
                onChange={(event) => set("pro_price_eur", event.target.value)}
                className="mt-1 bg-background/60 text-xs"
              />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
            <span className="text-[11px] text-muted-foreground">New sign-ups open</span>
            <Switch checked={!!settings.signups_open} onCheckedChange={(value) => set("signups_open", value)} />
          </div>
          <Button onClick={save} disabled={saving} className="w-full gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save settings
          </Button>
        </div>

        <div className="hud-panel space-y-3 p-4">
          <p className="hud-label">Broadcast notification</p>
          <Input
            value={broadcast.title}
            onChange={(event) => setBroadcast({ ...broadcast, title: event.target.value })}
            placeholder="Title"
            maxLength={120}
            className="bg-background/60 text-xs"
          />
          <Textarea
            value={broadcast.body}
            onChange={(event) => setBroadcast({ ...broadcast, body: event.target.value })}
            rows={3}
            maxLength={1000}
            placeholder="Message to every account"
            className="resize-none bg-background/60 text-xs"
          />
          <Select value={broadcast.type} onValueChange={(value) => setBroadcast({ ...broadcast, type: value })}>
            <SelectTrigger className="bg-background/60 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="system">System</SelectItem>
              <SelectItem value="account">Account</SelectItem>
              <SelectItem value="billing">Billing</SelectItem>
              <SelectItem value="ai">AI</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={send}
            disabled={sending || !broadcast.title.trim() || !broadcast.body.trim()}
            className="w-full gap-2"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />} Send to all users
          </Button>
        </div>
      </div>
    </div>
  );
}

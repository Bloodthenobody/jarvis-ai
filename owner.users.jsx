import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Search, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { ownerDeleteUser, ownerOverview, ownerUpdateUser } from "@/lib/server-fns";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { OWNER_EMAIL } from "@/lib/access";

export const Route = createFileRoute("/_authed/owner/users")({
  ssr: false,
  component: OwnerUsersPage,
});

function OwnerUsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState({ email: "", role: "user" });
  const [inviting, setInviting] = useState(false);

  const sendInvite = async () => {
    if (!invite.email.trim()) return;
    setInviting(true);
    try {
      await base44.users.inviteUser(invite.email.trim(), invite.role);
      toast.success(`Invite sent to ${invite.email.trim()}`);
      setInvite({ email: "", role: "user" });
      setInviteOpen(false);
      load();
    } catch (err) {
      toast.error(err?.message || "Could not send the invite.");
    } finally {
      setInviting(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ownerOverview({});
      setUsers(data.users || []);
    } catch (err) {
      toast.error(err?.message || "Could not load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const patch = async (userId, changes) => {
    setBusy(userId);
    try {
      await ownerUpdateUser({ data: { userId, ...changes } });
      setUsers((prev) => prev.map((user) => (user.id === userId ? { ...user, ...changes } : user)));
      toast.success("Account updated");
    } catch (err) {
      toast.error(err?.message || "Could not update this account.");
    } finally {
      setBusy("");
    }
  };

  const remove = async (userId) => {
    try {
      await ownerDeleteUser({ data: { userId } });
      setUsers((prev) => prev.filter((user) => user.id !== userId));
      toast.success("Account deleted");
    } catch (err) {
      toast.error(err?.message || "Could not delete this account.");
    } finally {
      setDeleting(null);
    }
  };

  const filtered = users.filter((user) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      String(user.email || "").toLowerCase().includes(term) ||
      String(user.full_name || "").toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email"
            className="bg-card/60 pl-8 text-xs"
          />
        </div>
        <Button variant="outline" onClick={() => setInviteOpen(true)} className="ml-auto gap-1.5">
          <UserPlus className="h-4 w-4" /> Invite user
        </Button>
      </div>

      <div className="hud-panel overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="bg-secondary/40 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Account</th>
              <th className="px-3 py-2">Plan</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Role</th>
              <th className="px-3 py-2">Suspended</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-[11px] text-muted-foreground">
                  <Loader2 className="mx-auto h-4 w-4 animate-spin" />
                </td>
              </tr>
            )}
            {!loading &&
              filtered.map((user) => {
                const isPlatformOwner = String(user.email || "").toLowerCase() === OWNER_EMAIL;
                return (
                  <tr key={user.id} className="align-middle">
                    <td className="px-3 py-2">
                      <p className="text-[11px] text-foreground">{user.full_name || "Unnamed"}</p>
                      <p className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">{user.email}</p>
                    </td>
                    <td className="px-3 py-2">
                      <Select
                        value={user.plan}
                        disabled={isPlatformOwner || busy === user.id}
                        onValueChange={(value) => patch(user.id, { plan: value, subscription_status: value === "pro" ? "active" : "none" })}
                      >
                        <SelectTrigger className="h-8 w-24 text-[11px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="free">Free</SelectItem>
                          <SelectItem value="pro">Pro</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-3 py-2">
                      <Select
                        value={user.account_type}
                        disabled={isPlatformOwner || busy === user.id}
                        onValueChange={(value) => patch(user.id, { account_type: value })}
                      >
                        <SelectTrigger className="h-8 w-28 text-[11px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="personal">Personal</SelectItem>
                          <SelectItem value="student">Student</SelectItem>
                          <SelectItem value="family">Family</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-3 py-2">
                      <Select
                        value={user.role}
                        disabled={isPlatformOwner || busy === user.id}
                        onValueChange={(value) => patch(user.id, { role: value })}
                      >
                        <SelectTrigger className="h-8 w-24 text-[11px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="user">User</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-3 py-2">
                      <Switch
                        checked={!!user.suspended}
                        disabled={isPlatformOwner || busy === user.id}
                        onCheckedChange={(checked) => patch(user.id, { suspended: checked })}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        disabled={isPlatformOwner}
                        onClick={() => setDeleting(user)}
                        aria-label="Delete account"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-[11px] text-muted-foreground">
                  No accounts match that search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="text-[10px] text-muted-foreground">
        The owner account ({OWNER_EMAIL}) is locked and always keeps unlimited access.
      </p>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite a user</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              type="email"
              value={invite.email}
              onChange={(event) => setInvite({ ...invite, email: event.target.value })}
              placeholder="name@email.com"
            />
            <Select value={invite.role} onValueChange={(value) => setInvite({ ...invite, role: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">User</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Admins can manage every account and all platform data. Only invite people you trust.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button onClick={sendInvite} disabled={inviting || !invite.email.trim()} className="gap-2">
              {inviting && <Loader2 className="h-4 w-4 animate-spin" />} Send invite
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this account?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.email} will lose access immediately. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => remove(deleting.id)}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

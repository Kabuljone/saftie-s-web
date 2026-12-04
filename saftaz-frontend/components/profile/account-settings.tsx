"use client";

import { Loader2, Pencil, Settings, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UsernameField, type UsernameState } from "@/components/auth/username-field";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/use-auth";
import { errorMessage } from "@/services/api";
import { deleteMe, updateMe } from "@/services/client";
import { PasswordSettings } from "./password-settings";

/** Profile → account: change username, password, delete account. */
export function AccountSettings() {
  const { user, demo, setUser, logout } = useAuth();
  const { show } = useToast();
  const router = useRouter();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [nameState, setNameState] = useState<UsernameState>("idle");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!user) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const next = name.trim();
    if (next === user.username) {
      setEditing(false);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const u = await updateMe({ username: next });
      setUser(u);
      setEditing(false);
      show({ variant: "success", title: "Нэр шинэчлэгдлээ", description: u.username });
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteMe();
      await logout();
      setDeleteOpen(false);
      show({ variant: "info", title: "Бүртгэл устгагдлаа", description: "Таныг дахин хүлээж байна." });
      router.replace("/");
    } catch (err) {
      setDeleteError(errorMessage(err));
      setDeleting(false);
    }
  }

  return (
    <Card>
      <div className="border-b border-border px-5 py-4">
        <p className="flex items-center gap-2 font-semibold"><Settings className="size-4 text-accent" /> Бүртгэлийн тохиргоо</p>
      </div>
      <div className="space-y-6 p-5">
        {editing ? (
          <form onSubmit={save} className="space-y-3" noValidate>
            <UsernameField id="profile-username" value={name} onChange={setName} onStateChange={setNameState} current={user.username} autoFocus />
            {saveError && <p className="text-sm text-live" role="alert">{saveError}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving || nameState === "bad" || nameState === "checking" || !name.trim()}>
                {saving && <Loader2 className="animate-spin" />} Хадгалах
              </Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(false)} disabled={saving}>Болих</Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted">Хэрэглэгчийн нэр</p>
              <p className="mt-0.5 font-semibold">{user.username}</p>
            </div>
            <Button
              variant="secondary"
              disabled={demo}
              onClick={() => {
                setName(user.username);
                setSaveError(null);
                setEditing(true);
              }}
            >
              <Pencil /> Нэр солих
            </Button>
          </div>
        )}

        <PasswordSettings />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <div className="max-w-md">
            <p className="font-semibold text-live">Бүртгэл устгах</p>
            <p className="mt-0.5 text-sm text-muted">Оноо, check-in, мэдэгдэл устгагдаж, нэр тань нуугдана. Энэ үйлдлийг буцаах боломжгүй.</p>
          </div>
          <Button
            variant="danger"
            disabled={demo}
            onClick={() => {
              setConfirm("");
              setDeleteError(null);
              setDeleteOpen(true);
            }}
          >
            <Trash2 /> Устгах
          </Button>
        </div>
      </div>

      <Dialog open={deleteOpen} onClose={() => !deleting && setDeleteOpen(false)} title="Бүртгэлээ устгах уу?" className="max-w-md">
        <div className="space-y-4 p-5 sm:p-6">
          <p className="text-sm text-muted">
            Баталгаажуулахын тулд хэрэглэгчийн нэрээ <span className="font-semibold text-fg">{user.username}</span> гэж бичнэ үү.
          </p>
          <div>
            <Label htmlFor="delete-confirm">Хэрэглэгчийн нэр</Label>
            <Input
              id="delete-confirm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="text-base sm:text-sm"
            />
          </div>
          {deleteError && <p className="text-sm text-live" role="alert">{deleteError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteOpen(false)} disabled={deleting}>Болих</Button>
            <Button variant="danger" onClick={() => void remove()} disabled={deleting || confirm.trim() !== user.username}>
              {deleting && <Loader2 className="animate-spin" />} Бүрмөсөн устгах
            </Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
}

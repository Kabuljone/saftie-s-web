"use client";

import { KeyRound, Loader2 } from "lucide-react";
import { useState } from "react";
import { FormError, PasswordHint, PasswordInput, passwordProblem } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/use-auth";
import { errorMessage } from "@/services/api";
import { changePassword } from "@/services/client";

/** Profile → account: change the password, or set one for a Google/Discord-only account. */
export function PasswordSettings() {
  const { user, demo, setUser } = useAuth();
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;
  const hasPassword = !!user.hasPassword;

  function reset() {
    setCurrent("");
    setPassword("");
    setConfirm("");
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (hasPassword && !current) return setError("Одоогийн нууц үгээ оруулна уу.");
    const problem = passwordProblem(password, user.email);
    if (problem) return setError(problem);
    if (password !== confirm) return setError("Шинэ нууц үгнүүд таарахгүй байна.");
    setPending(true);
    setError(null);
    try {
      await changePassword(password, hasPassword ? current : undefined);
      setUser({ ...user, hasPassword: true });
      setOpen(false);
      reset();
      show({
        variant: "success",
        title: hasPassword ? "Нууц үг солигдлоо" : "Нууц үг тохируулагдлаа",
        description: "Бусад төхөөрөмж дээрх нэвтрэлт хаагдлаа.",
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="border-t border-border pt-5">
      {!open ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-md">
            <p className="font-semibold">Нууц үг</p>
            <p className="mt-0.5 text-sm text-muted">
              {hasPassword
                ? "И-мэйл + нууц үгээр нэвтэрдэг. Нууц үгээ үе үе солиорой."
                : "Та Google / Discord-оор нэвтэрдэг. Нууц үг тохируулбал и-мэйлээрээ ч нэвтэрч болно."}
            </p>
          </div>
          <Button
            variant="secondary"
            disabled={demo}
            onClick={() => {
              reset();
              setOpen(true);
            }}
          >
            <KeyRound /> {hasPassword ? "Нууц үг солих" : "Нууц үг тохируулах"}
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="max-w-md space-y-4" noValidate>
          <p className="font-semibold">{hasPassword ? "Нууц үг солих" : "Нууц үг тохируулах"}</p>
          {hasPassword && (
            <div>
              <Label htmlFor="pw-current">Одоогийн нууц үг</Label>
              <PasswordInput id="pw-current" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            </div>
          )}
          <div>
            <Label htmlFor="pw-new">Шинэ нууц үг</Label>
            <PasswordInput id="pw-new" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={128} />
            <PasswordHint password={password} />
          </div>
          <div>
            <Label htmlFor="pw-confirm">Шинэ нууц үг давтах</Label>
            <PasswordInput id="pw-confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} maxLength={128} />
            {confirm && confirm !== password && <p className="mt-1.5 text-xs text-live">Нууц үгнүүд таарахгүй байна.</p>}
          </div>
          <FormError>{error}</FormError>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />} Хадгалах
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>Болих</Button>
          </div>
        </form>
      )}
    </div>
  );
}

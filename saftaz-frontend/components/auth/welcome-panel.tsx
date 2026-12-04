"use client";

import { Gift, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { UsernameField, type UsernameState } from "@/components/auth/username-field";
import { LogoMark } from "@/components/shared/logo";
import { Button, ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { safeNext, useAuth } from "@/hooks/use-auth";
import { usePoints } from "@/hooks/use-points";
import { ApiError, errorMessage } from "@/services/api";
import { onboard } from "@/services/client";

/** Finish sign-up after the first Google/Discord login: pick a username, accept the terms. */
export function WelcomePanel() {
  const { user, loading, needsOnboarding, setUser } = useAuth();
  const { reload } = usePoints();
  const { show } = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));

  const [username, setUsername] = useState("");
  const [prefilled, setPrefilled] = useState(false);
  const [nameState, setNameState] = useState<UsernameState>("idle");
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prefill with the suggestion the API generated from the Google/Discord name.
  useEffect(() => {
    if (user && !prefilled) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUsername(user.username);
      setPrefilled(true);
    }
  }, [user, prefilled]);

  // Already finished (or a demo session): nothing to do here.
  useEffect(() => {
    if (!loading && user && !needsOnboarding) router.replace(next);
  }, [loading, user, needsOnboarding, next, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!accepted || nameState === "bad" || pending) return;
    setPending(true);
    setError(null);
    try {
      const u = await onboard(username.trim());
      setUser(u);
      void reload();
      show({ variant: "points", title: "Тавтай морил! +100 оноо", description: "Бүртгэл амжилттай дууслаа." });
      router.replace(next);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ALREADY_ONBOARDED") {
        router.replace(next);
        return;
      }
      setError(errorMessage(err));
      setPending(false);
    }
  }

  if (loading) return <Skeleton className="h-[30rem] w-full max-w-md" />;

  if (!user) {
    return (
      <div className="w-full max-w-md rounded-[24px] border border-border bg-surface/90 p-8 text-center">
        <h1 className="font-display text-2xl font-bold">Эхлээд нэвтэрнэ үү</h1>
        <p className="mt-2 text-sm text-muted">Бүртгүүлэхийн тулд и-мэйл хаягаараа эсвэл Google / Discord-оор нэвтэрнэ.</p>
        <ButtonLink href="/login" className="mt-6">Нэвтрэх / Бүртгүүлэх</ButtonLink>
      </div>
    );
  }

  const canSubmit = accepted && username.trim().length > 0 && nameState !== "bad" && nameState !== "checking" && !pending;

  return (
    <form onSubmit={submit} className="w-full max-w-md rounded-[24px] border border-border bg-surface/90 p-6 shadow-2xl backdrop-blur sm:p-8" noValidate>
      <LogoMark className="mx-auto size-14" />
      <h1 className="mt-5 text-center font-display text-2xl font-bold">Бүртгэлээ дуусгая</h1>
      <p className="mt-2 text-center text-sm text-muted">Leaderboard болон giveaway-д харагдах нэрээ сонгоно уу.</p>

      <div className="mt-5 flex items-center gap-3 rounded-[var(--radius-control)] bg-accent/10 px-4 py-3 text-sm text-accent ring-1 ring-accent/30">
        <Gift className="size-5 shrink-0" /> Бүртгэлээ дуусгахад +100 оноо бэлэглэнэ.
      </div>

      <div className="mt-6">
        <UsernameField value={username} onChange={setUsername} onStateChange={setNameState} autoFocus />
      </div>

      <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[var(--color-primary)]"
        />
        <span className="text-muted">
          <Link href="/terms" target="_blank" className="font-medium text-fg underline underline-offset-2 hover:text-accent">Үйлчилгээний нөхцөл</Link>{" "}
          болон{" "}
          <Link href="/privacy" target="_blank" className="font-medium text-fg underline underline-offset-2 hover:text-accent">Нууцлалын бодлого</Link>
          той зөвшөөрч байна
        </span>
      </label>

      {error && <p className="mt-4 rounded-[var(--radius-control)] bg-live/10 px-4 py-3 text-sm text-live ring-1 ring-live/30" role="alert">{error}</p>}

      <Button type="submit" size="lg" className="mt-6 w-full" disabled={!canSubmit}>
        {pending && <Loader2 className="animate-spin" />} Бүртгэл дуусгах
      </Button>
    </form>
  );
}

"use client";

import { Eye, EyeOff } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/shared/logo";
import { Input } from "@/components/ui/input";
import { safeNext, useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

/** Glass card used by /login, /signup and /forgot-password. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="w-full max-w-md rounded-[24px] border border-border bg-surface/90 p-6 shadow-2xl backdrop-blur sm:p-8">
      <LogoMark className="mx-auto size-14" />
      <h1 className="mt-5 text-center font-display text-2xl font-bold">{title}</h1>
      {subtitle && <p className="mt-2 text-center text-sm text-muted">{subtitle}</p>}
      {children}
    </div>
  );
}

export function FormError({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p className="rounded-[var(--radius-control)] bg-live/10 px-4 py-3 text-sm text-live ring-1 ring-live/30" role="alert">
      {children}
    </p>
  );
}

/** "эсвэл" divider between the password form and the social buttons. */
export function OrDivider() {
  return (
    <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wide text-muted" aria-hidden="true">
      <span className="h-px flex-1 bg-border" /> эсвэл <span className="h-px flex-1 bg-border" />
    </div>
  );
}

/** Password input with a show/hide toggle. 16 px text on phones so iOS doesn't zoom. */
export function PasswordInput({ className, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className={cn("pr-11 text-base sm:text-sm", className)} spellCheck={false} autoCapitalize="none" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[var(--radius-control)] text-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        aria-label={visible ? "Нууц үгийг нуух" : "Нууц үгийг харуулах"}
        aria-pressed={visible}
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Client-side check mirroring the API rules (8–128 chars, not equal to the e-mail). */
export function passwordProblem(password: string, email?: string): string | null {
  if (password.length < PASSWORD_MIN) return `Нууц үг дор хаяж ${PASSWORD_MIN} тэмдэгт байна.`;
  if (password.length > PASSWORD_MAX) return `Нууц үг ${PASSWORD_MAX}-аас ихгүй тэмдэгт байна.`;
  if (email && password.trim().toLowerCase() === email.trim().toLowerCase()) return "Нууц үг и-мэйлтэй ижил байж болохгүй.";
  return null;
}

/** Simple strength hint: length + character variety. */
export function PasswordHint({ password }: { password: string }) {
  if (!password) return <p className="mt-1.5 text-xs text-muted">Дор хаяж {PASSWORD_MIN} тэмдэгт.</p>;
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(password)).length;
  const long = password.length >= PASSWORD_MIN;
  const score = !long ? 1 : password.length >= 12 && variety >= 3 ? 3 : variety >= 2 ? 2 : 1;
  const labels = ["", "Сул", "Дунд зэрэг", "Сайн"];
  const colors = ["", "bg-live", "bg-warning", "bg-accent"];
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-full", i <= score ? colors[score] : "bg-white/10")} />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-muted">
        {long ? labels[score] : `Дор хаяж ${PASSWORD_MIN} тэмдэгт (${password.length}/${PASSWORD_MIN}).`}
        {long && score < 3 && " · Том, жижиг үсэг, тоо, тэмдэгт холивол илүү найдвартай."}
      </p>
    </div>
  );
}

/** Same-site path only (the API's `next`, e.g. /welcome?next=%2Flive). */
const isLocalPath = (p: string | null | undefined): p is string => !!p && p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/\\");

/**
 * Sends a signed-in visitor on: to the API's `next` when set via `setTarget` (after password login / OTP),
 * else to /welcome (keeping ?next=) when the sign-up isn't finished, else to ?next= or /profile.
 * Returns the safe `next` path for API calls.
 */
export function useRedirectWhenSignedIn() {
  const { user, needsOnboarding } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [target, setTarget] = useState<string | null>(null);
  useEffect(() => {
    if (!user) return;
    router.replace(isLocalPath(target) ? target : needsOnboarding ? `/welcome?next=${encodeURIComponent(next)}` : next);
  }, [user, needsOnboarding, router, next, target]);
  return { next, setTarget };
}

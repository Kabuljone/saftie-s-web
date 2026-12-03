"use client";

import { Check, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Input, Label } from "@/components/ui/input";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { checkUsername } from "@/services/client";
import type { UsernameUnavailableReason } from "@/types";

/** Same rule as the API: 3–20 chars of latin letters, digits, _ and . */
export const USERNAME_RE = /^[A-Za-z0-9_.]{3,20}$/;

const reasonText: Record<UsernameUnavailableReason, string> = {
  taken: "Энэ нэрийг өөр хүн аль хэдийн авсан байна.",
  invalid: "3–20 тэмдэгт: латин үсэг, тоо, _ болон . л болно.",
  reserved: "Энэ нэрийг ашиглах боломжгүй. Өөр нэр сонгоно уу.",
};

export type UsernameState = "idle" | "checking" | "ok" | "bad" | "unknown";

/**
 * Username input with debounced availability check (GET /users/username-available).
 * `current` = the user's present name, which always counts as available.
 */
export function UsernameField({
  value,
  onChange,
  onStateChange,
  current,
  id = "username",
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  onStateChange?: (s: UsernameState) => void;
  current?: string;
  id?: string;
  autoFocus?: boolean;
}) {
  const debounced = useDebounce(value.trim(), 400);
  const [result, setResult] = useState<{ name: string; state: UsernameState; msg: string | null }>({ name: "", state: "idle", msg: null });

  const trimmed = value.trim();
  const localInvalid = trimmed.length > 0 && !USERNAME_RE.test(trimmed);
  const same = !!current && trimmed.toLowerCase() === current.toLowerCase();

  useEffect(() => {
    const name = debounced;
    if (!name || !USERNAME_RE.test(name) || (current && name.toLowerCase() === current.toLowerCase())) return;
    let cancelled = false;
    checkUsername(name)
      .then((r) => {
        if (cancelled) return;
        setResult({ name, state: r.available ? "ok" : "bad", msg: r.available ? null : reasonText[r.reason ?? "taken"] });
      })
      .catch(() => {
        if (!cancelled) setResult({ name, state: "unknown", msg: null });
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, current]);

  const state: UsernameState = !trimmed
    ? "idle"
    : localInvalid
      ? "bad"
      : same
        ? "ok"
        : result.name === trimmed
          ? result.state
          : "checking";
  const message = localInvalid ? reasonText.invalid : state === "bad" ? result.msg : null;

  useEffect(() => {
    onStateChange?.(state);
  }, [state, onStateChange]);

  return (
    <div>
      <Label htmlFor={id}>Хэрэглэгчийн нэр</Label>
      <div className="relative">
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={20}
          autoFocus={autoFocus}
          aria-invalid={state === "bad"}
          aria-describedby={`${id}-hint`}
          className={cn("pr-10 text-base sm:text-sm", state === "bad" && "border-live focus:border-live focus:ring-live/30", state === "ok" && "border-accent/60")}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true">
          {state === "checking" && <Loader2 className="size-4 animate-spin text-muted" />}
          {state === "ok" && <Check className="size-4 text-accent" />}
          {state === "bad" && <X className="size-4 text-live" />}
        </span>
      </div>
      <p id={`${id}-hint`} className={cn("mt-1.5 text-xs", state === "bad" ? "text-live" : "text-muted")} role={state === "bad" ? "alert" : undefined}>
        {message ?? (state === "ok" && !same ? "Энэ нэр чөлөөтэй байна." : "3–20 тэмдэгт: латин үсэг, тоо, _ болон .")}
      </p>
    </div>
  );
}

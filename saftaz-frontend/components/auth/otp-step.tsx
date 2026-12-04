"use client";

import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ApiError, errorMessage } from "@/services/api";
import { resendOtp } from "@/services/client";
import type { OtpChallenge } from "@/types";
import { FormError } from "./auth-card";

const LENGTH = 6;

/**
 * Six one-digit boxes. Typing, pasting the whole code, and iOS/Android "From Messages/Mail"
 * autofill (autocomplete=one-time-code puts all digits into the first box) all work.
 */
export function OtpInput({
  onChange,
  onComplete,
  disabled,
  invalid,
  autoFocus = true,
}: {
  onChange: (code: string) => void;
  onComplete?: (code: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array(LENGTH).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  function commit(nextDigits: string[], focusIndex?: number) {
    setDigits(nextDigits);
    const code = nextDigits.join("");
    onChange(code);
    if (focusIndex !== undefined) refs.current[Math.min(focusIndex, LENGTH - 1)]?.focus();
    if (code.length === LENGTH && nextDigits.every(Boolean)) onComplete?.(code);
  }

  function fill(from: number, raw: string) {
    const only = raw.replace(/\D/g, "");
    if (!only) return;
    // A full code always fills from the first box (autofill / paste of the whole code).
    const start = only.length >= LENGTH ? 0 : from;
    const next = [...digits];
    only
      .slice(0, LENGTH - start)
      .split("")
      .forEach((d, k) => {
        next[start + k] = d;
      });
    commit(next, start + only.length);
  }

  return (
    <div className="flex justify-center gap-2 sm:gap-2.5" role="group" aria-label="6 оронтой код">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`Кодын ${i + 1}-р орон`}
          aria-invalid={invalid || undefined}
          className={cn(
            "h-12 w-10 rounded-[var(--radius-control)] border bg-bg/60 text-center font-display text-xl font-bold text-fg transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50 min-[360px]:w-11 sm:h-14 sm:w-12",
            invalid ? "border-live/60" : "border-border",
          )}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) {
              const next = [...digits];
              next[i] = "";
              commit(next);
              return;
            }
            fill(i, v.length > 1 && d ? v.replace(d, "") || v : v);
          }}
          onPaste={(e) => {
            e.preventDefault();
            fill(i, e.clipboardData.getData("text"));
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !d && i > 0) {
              e.preventDefault();
              const next = [...digits];
              next[i - 1] = "";
              commit(next, i - 1);
            } else if (e.key === "ArrowLeft" && i > 0) {
              e.preventDefault();
              refs.current[i - 1]?.focus();
            } else if (e.key === "ArrowRight" && i < LENGTH - 1) {
              e.preventDefault();
              refs.current[i + 1]?.focus();
            }
          }}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}

function attemptsLeft(err: unknown): number | null {
  if (!(err instanceof ApiError) || !Array.isArray(err.errors)) return null;
  const first = err.errors[0] as { attemptsLeft?: unknown } | undefined;
  return typeof first?.attemptsLeft === "number" ? first.attemptsLeft : null;
}

/**
 * "Enter the code we e-mailed you" step. `onSubmit` receives the 6 digits and throws the API error on failure.
 * Extra fields (e.g. a new password) can be passed as children; then the code is not auto-submitted.
 */
export function OtpStep({
  challenge: initial,
  title,
  description,
  onSubmit,
  onBack,
  submitLabel = "Баталгаажуулах",
  canSubmit = true,
  children,
}: {
  challenge: OtpChallenge;
  title: string;
  description?: React.ReactNode;
  onSubmit: (challengeId: string, code: string) => Promise<void>;
  onBack: () => void;
  submitLabel?: string;
  /** Extra validation of the children's fields. */
  canSubmit?: boolean;
  children?: React.ReactNode;
}) {
  const [challenge, setChallenge] = useState(initial);
  const [code, setCode] = useState("");
  const [inputKey, setInputKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dead, setDead] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [resendLeft, setResendLeft] = useState(initial.resendIn);
  const [resending, setResending] = useState(false);
  const autoSubmit = !children;

  useEffect(() => {
    if (resendLeft <= 0) return;
    const id = window.setTimeout(() => setResendLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [resendLeft]);

  async function submit(value = code) {
    if (pending || dead || value.length !== LENGTH || !canSubmit) return;
    setPending(true);
    setError(null);
    setInfo(null);
    try {
      await onSubmit(challenge.challengeId, value);
    } catch (err) {
      const errCode = err instanceof ApiError ? err.code : undefined;
      if (errCode === "OTP_INVALID") {
        const left = attemptsLeft(err);
        setError(left !== null ? `Код буруу байна. Үлдсэн оролдлого: ${left}.` : errorMessage(err));
        setCode("");
        setInputKey((k) => k + 1);
      } else if (errCode === "OTP_EXPIRED" || errCode === "OTP_TOO_MANY_ATTEMPTS") {
        setError(errorMessage(err));
        setDead(errCode === "OTP_TOO_MANY_ATTEMPTS");
        setCode("");
        setInputKey((k) => k + 1);
      } else {
        setError(errorMessage(err));
      }
      setPending(false);
    }
  }

  async function resend() {
    setResending(true);
    setError(null);
    setInfo(null);
    try {
      const next = await resendOtp(challenge.challengeId);
      setChallenge(next);
      setResendLeft(next.resendIn);
      setDead(false);
      setCode("");
      setInputKey((k) => k + 1);
      setInfo("Шинэ код илгээлээ.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setResending(false);
    }
  }

  return (
    <form
      className="mt-6 space-y-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="text-center">
        <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-accent/10 text-accent ring-1 ring-accent/30">
          <MailCheck className="size-5" />
        </span>
        <p className="mt-3 font-semibold">{title}</p>
        <p className="mt-1 text-sm text-muted">
          {description ?? "И-мэйл рүү илгээсэн 6 оронтой кодыг оруулна уу."}{" "}
          <span className="break-all font-medium text-fg">{challenge.email}</span>
        </p>
        <p className="mt-1 text-xs text-muted">Код {Math.round(challenge.expiresIn / 60)} минут хүчинтэй. Spam хавтсаа ч шалгаарай.</p>
      </div>

      <OtpInput
        key={inputKey}
        onChange={setCode}
        onComplete={autoSubmit ? (c) => void submit(c) : undefined}
        disabled={pending || dead}
        invalid={!!error}
      />

      {children}

      <FormError>{error}</FormError>
      {info && <p className="text-center text-sm text-accent" role="status">{info}</p>}

      {dead ? (
        <Button type="button" className="w-full" onClick={onBack}>Эхнээс нь эхлэх</Button>
      ) : (
        <Button type="submit" className="w-full" disabled={pending || code.length !== LENGTH || !canSubmit}>
          {pending && <Loader2 className="animate-spin" />} {submitLabel}
        </Button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-muted hover:text-fg" disabled={pending}>
          <ArrowLeft className="size-4" /> Буцах
        </button>
        <button
          type="button"
          onClick={() => void resend()}
          disabled={resendLeft > 0 || resending || pending}
          className="font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
        >
          {resending ? "Илгээж байна…" : resendLeft > 0 ? `Код дахин авах (${resendLeft}с)` : "Код дахин авах"}
        </button>
      </div>
    </form>
  );
}

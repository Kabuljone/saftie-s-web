"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { errorMessage } from "@/services/api";
import { forgotPassword, resetPassword } from "@/services/client";
import type { OtpChallenge } from "@/types";
import { AuthCard, EMAIL_RE, FormError, PasswordHint, PasswordInput, passwordProblem, useRedirectWhenSignedIn } from "./auth-card";
import { OtpStep } from "./otp-step";

/** /forgot-password: e-mail → code + new password → signed in (other sessions are signed out). */
export function ForgotPanel() {
  const { refresh } = useAuth();
  const { next, setTarget } = useRedirectWhenSignedIn();

  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const loginHref = `/login${next !== "/profile" ? `?next=${encodeURIComponent(next)}` : ""}`;
  const problem = password ? passwordProblem(password, email) : "empty";
  const mismatch = !!confirm && confirm !== password;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const mail = email.trim();
    if (!EMAIL_RE.test(mail)) return setFormError("Зөв и-мэйл хаяг оруулна уу.");
    setPending(true);
    setFormError(null);
    try {
      setChallenge(await forgotPassword(mail));
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (challenge) {
    return (
      <AuthCard title="Шинэ нууц үг">
        <OtpStep
          challenge={challenge}
          title="Кодоо оруулна уу"
          description="Хэрэв энэ и-мэйлээр бүртгэл байгаа бол 6 оронтой код илгээлээ:"
          submitLabel="Нууц үг солих"
          canSubmit={!problem && !mismatch}
          onSubmit={async (id, code) => {
            setTarget((await resetPassword(id, code, password, next)).next);
            await refresh();
          }}
          onBack={() => setChallenge(null)}
        >
          <div className="space-y-4">
            <div>
              <Label htmlFor="reset-password">Шинэ нууц үг</Label>
              <PasswordInput id="reset-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={128} />
              <PasswordHint password={password} />
              {password && problem && problem !== "empty" && <p className="mt-1 text-xs text-live">{problem}</p>}
            </div>
            <div>
              <Label htmlFor="reset-confirm">Шинэ нууц үг давтах</Label>
              <PasswordInput id="reset-confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} maxLength={128} />
              {mismatch && <p className="mt-1.5 text-xs text-live">Нууц үгнүүд таарахгүй байна.</p>}
            </div>
          </div>
        </OtpStep>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Нууц үг сэргээх" subtitle="Бүртгэлтэй и-мэйлээ оруулбал нууц үг солих код илгээнэ.">
      <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
        <div>
          <Label htmlFor="forgot-email">И-мэйл</Label>
          <Input
            id="forgot-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@gmail.com"
            className="text-base sm:text-sm"
            required
          />
        </div>
        <FormError>{formError}</FormError>
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Код авах
        </Button>
        <p className="text-center text-sm text-muted">
          <Link href={loginHref} className="font-semibold text-accent hover:underline">Нэвтрэх хуудас руу буцах</Link>
        </p>
      </form>
    </AuthCard>
  );
}

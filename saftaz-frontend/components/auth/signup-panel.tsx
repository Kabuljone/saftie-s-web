"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { errorMessage } from "@/services/api";
import { fetchLoginProviders, signup, verifyOtp } from "@/services/client";
import type { OtpChallenge } from "@/types";
import { AuthCard, EMAIL_RE, FormError, PasswordHint, PasswordInput, passwordProblem, useRedirectWhenSignedIn } from "./auth-card";
import { PrivacyNote } from "./login-panel";
import { OtpStep } from "./otp-step";

/** /signup: e-mail + password → e-mailed code → account created → /welcome (username + terms). */
export function SignupPanel() {
  const { refresh } = useAuth();
  const { next, setTarget } = useRedirectWhenSignedIn();
  const [available, setAvailable] = useState<boolean | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);

  useEffect(() => {
    fetchLoginProviders().then(
      (p) => setAvailable(p.password),
      () => setAvailable(null),
    );
  }, []);

  const loginHref = `/login${next !== "/profile" ? `?next=${encodeURIComponent(next)}` : ""}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const mail = email.trim();
    if (!EMAIL_RE.test(mail)) return setFormError("Зөв и-мэйл хаяг оруулна уу.");
    const problem = passwordProblem(password, mail);
    if (problem) return setFormError(problem);
    if (password !== confirm) return setFormError("Нууц үгнүүд таарахгүй байна.");
    setPending(true);
    setFormError(null);
    try {
      setChallenge(await signup(mail, password));
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (challenge) {
    return (
      <AuthCard title="И-мэйлээ баталгаажуулах">
        <OtpStep
          challenge={challenge}
          title="Бараг боллоо!"
          description="Бүртгэлээ үүсгэхийн тулд илгээсэн 6 оронтой кодыг оруулна уу:"
          submitLabel="Бүртгэл үүсгэх"
          onSubmit={async (id, code) => {
            setTarget((await verifyOtp(id, code, next)).next);
            await refresh(); // → /welcome to pick a username
          }}
          onBack={() => setChallenge(null)}
        />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Бүртгүүлэх" subtitle="И-мэйлээр бүртгэл үүсгээд оноо цуглуулж, giveaway-д оролцоорой.">
      {available === false ? (
        <div className="mt-6 space-y-4">
          <p className="rounded-[var(--radius-control)] bg-warning/10 px-4 py-3 text-sm text-warning ring-1 ring-warning/30">
            И-мэйлээр бүртгүүлэх одоогоор боломжгүй байна.
          </p>
          <Link href={loginHref} className="block text-center text-sm font-semibold text-accent hover:underline">Нэвтрэх хуудас руу</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
          <div>
            <Label htmlFor="signup-email">И-мэйл</Label>
            <Input
              id="signup-email"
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
          <div>
            <Label htmlFor="signup-password">Нууц үг</Label>
            <PasswordInput
              id="signup-password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={128}
              aria-describedby="signup-password-hint"
              required
            />
            <div id="signup-password-hint">
              <PasswordHint password={password} />
            </div>
          </div>
          <div>
            <Label htmlFor="signup-confirm">Нууц үг давтах</Label>
            <PasswordInput id="signup-confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} maxLength={128} required />
            {confirm && confirm !== password && <p className="mt-1.5 text-xs text-live">Нууц үгнүүд таарахгүй байна.</p>}
          </div>
          <FormError>{formError}</FormError>
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Үргэлжлүүлэх
          </Button>
          <p className="text-center text-sm text-muted">
            Бүртгэлтэй юу?{" "}
            <Link href={loginHref} className="font-semibold text-accent hover:underline">Нэвтрэх</Link>
          </p>
        </form>
      )}
      <PrivacyNote />
    </AuthCard>
  );
}

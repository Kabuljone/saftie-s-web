"use client";

import { FlaskConical, Loader2, ShieldCheck, Terminal } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SocialIcon } from "@/components/shared/social-icon";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { siteConfig } from "@/lib/config";
import { ApiError, ApiUnavailableError, authUrl, errorMessage } from "@/services/api";
import { devLogin, fetchLoginProviders, login, verifyOtp } from "@/services/client";
import type { LoginProviders, OtpChallenge } from "@/types";
import { AuthCard, EMAIL_RE, FormError, OrDivider, PasswordInput, useRedirectWhenSignedIn } from "./auth-card";
import { OtpStep } from "./otp-step";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path fill="#4285F4" d="M22 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.6a4.8 4.8 0 0 1-2.1 3.1v2.6h3.4c2-1.8 3.1-4.5 3.1-7.5Z" />
      <path fill="#34A853" d="M12 22c2.8 0 5.2-.9 6.9-2.5l-3.4-2.6c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.7v2.7A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.2 13.6a6 6 0 0 1 0-3.9V7H2.7a10 10 0 0 0 0 9l3.5-2.4Z" />
      <path fill="#EA4335" d="M12 6c1.5 0 2.9.5 4 1.5l3-3A10 10 0 0 0 2.7 7l3.5 2.7C7 7.8 9.3 6 12 6Z" />
    </svg>
  );
}

const errors: Record<string, string> = {
  oauth_failed: "Нэвтрэлт амжилтгүй боллоо. Дахин оролдоно уу.",
  access_denied: "Та зөвшөөрөл өгөөгүй тул нэвтрэх боломжгүй.",
  banned: "Таны бүртгэл түр хаагдсан байна.",
  provider_unavailable: "Энэ нэвтрэх арга одоогоор идэвхжээгүй байна.",
};

const devAccounts = [
  { key: "admin", label: "Admin-аар нэвтрэх", email: "admin@saftaz.mn", username: "SaftazAdmin" },
  { key: "viewer", label: "Viewer-ээр нэвтрэх", email: "viewer@saftaz.mn", username: "DemoViewer" },
] as const;

/** Local development only (NEXT_PUBLIC_DEV_LOGIN=true): log in without Google/Discord. */
function DevLoginBox() {
  const { refresh } = useAuth();
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function login(acc: (typeof devAccounts)[number]) {
    setPending(acc.key);
    setError(null);
    try {
      await devLogin(acc.email, acc.username);
      await refresh();
      router.push("/profile");
    } catch (e) {
      setError(
        e instanceof ApiUnavailableError
          ? "Backend API ажиллахгүй байна."
          : e instanceof ApiError && e.status === 404
            ? "Backend дээр DEV_LOGIN_ENABLED=true биш байна."
            : e instanceof Error
              ? e.message
              : "Нэвтэрч чадсангүй.",
      );
      setPending(null);
    }
  }

  return (
    <div className="mt-6 rounded-[var(--radius-control)] border border-dashed border-primary/50 bg-primary/5 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold"><Terminal className="size-4 text-primary" /> Локал туршилт</p>
      <p className="mt-1 text-xs text-muted">Зөвхөн локал орчинд: Google / Discord-гүйгээр туршилтын хэрэглэгчээр нэвтэрнэ.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {devAccounts.map((acc) => (
          <Button key={acc.key} variant={acc.key === "admin" ? "primary" : "secondary"} onClick={() => void login(acc)} disabled={!!pending}>
            {pending === acc.key && <Loader2 className="animate-spin" />} {acc.label}
          </Button>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-live" role="alert">{error}</p>}
    </div>
  );
}

export function LoginPanel() {
  const { apiDown, startDemo, loading, refresh } = useAuth();
  const params = useSearchParams();
  const error = params.get("error");
  const { next, setTarget } = useRedirectWhenSignedIn();
  // null = still checking (or API down): show every option.
  const [providers, setProviders] = useState<LoginProviders | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);

  useEffect(() => {
    fetchLoginProviders().then(setProviders, () => setProviders(null));
  }, []);

  const showPassword = providers?.password ?? true;
  const showGoogle = providers?.google ?? true;
  const showDiscord = providers?.discord ?? true;
  const nothing = providers && !providers.google && !providers.discord && !providers.password;
  const signupHref = `/signup${next !== "/profile" ? `?next=${encodeURIComponent(next)}` : ""}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const mail = email.trim();
    if (!EMAIL_RE.test(mail)) return setFormError("Зөв и-мэйл хаяг оруулна уу.");
    if (!password) return setFormError("Нууц үгээ оруулна уу.");
    setPending(true);
    setFormError(null);
    try {
      const r = await login(mail, password, next);
      if (r.otpRequired) {
        setChallenge(r);
        setPending(false);
      } else {
        setTarget(r.next);
        await refresh(); // the redirect effect takes it from here
      }
    } catch (err) {
      setFormError(errorMessage(err));
      setPending(false);
    }
  }

  if (challenge) {
    return (
      <AuthCard title="Шинэ төхөөрөмж">
        <OtpStep
          challenge={challenge}
          title="Шинэ төхөөрөмж илэрлээ"
          description="Аюулгүй байдлын үүднээс энэ төхөөрөмжийг баталгаажуулна. Илгээсэн 6 оронтой кодыг оруулна уу:"
          onSubmit={async (id, code) => {
            setTarget((await verifyOtp(id, code, next)).next);
            await refresh();
          }}
          onBack={() => {
            setChallenge(null);
            setPassword("");
          }}
        />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Нэвтрэх" subtitle="Оноо цуглуулж, giveaway-д оролцоход нэвтэрнэ үү.">
      {error && <div className="mt-5"><FormError>{errors[error] ?? "Алдаа гарлаа."}</FormError></div>}

      {nothing && (
        <p className="mt-5 rounded-[var(--radius-control)] bg-warning/10 px-4 py-3 text-sm text-warning ring-1 ring-warning/30">
          Нэвтрэлт удахгүй нээгдэнэ.
        </p>
      )}

      {showPassword && (
        <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
          <div>
            <Label htmlFor="login-email">И-мэйл</Label>
            <Input
              id="login-email"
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
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <Label htmlFor="login-password" className="mb-0">Нууц үг</Label>
              <Link
                href={`/forgot-password${next !== "/profile" ? `?next=${encodeURIComponent(next)}` : ""}`}
                className="text-xs font-medium text-accent hover:underline"
              >
                Нууц үгээ мартсан?
              </Link>
            </div>
            <PasswordInput id="login-password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <FormError>{formError}</FormError>
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Нэвтрэх
          </Button>
          <p className="text-center text-sm text-muted">
            Бүртгэлгүй юу?{" "}
            <Link href={signupHref} className="font-semibold text-accent hover:underline">Бүртгүүлэх</Link>
          </p>
        </form>
      )}

      {(showGoogle || showDiscord) && (
        <>
          {showPassword ? <OrDivider /> : <div className="mt-7" />}
          <div className="space-y-3">
            {showGoogle && (
              <a
                href={authUrl("google")}
                className="flex h-12 w-full items-center justify-center gap-3 rounded-[var(--radius-control)] bg-white font-semibold text-[#1f1f1f] transition-opacity hover:opacity-90"
              >
                <GoogleIcon /> Google-ээр нэвтрэх
              </a>
            )}
            {showDiscord && (
              <a
                href={authUrl("discord")}
                className="flex h-12 w-full items-center justify-center gap-3 rounded-[var(--radius-control)] bg-[#5865F2] font-semibold text-white transition-opacity hover:opacity-90"
              >
                <SocialIcon platform="discord" /> Discord-оор нэвтрэх
              </a>
            )}
          </div>
        </>
      )}

      {siteConfig.devLogin && <DevLoginBox />}

      {!loading && apiDown && siteConfig.enableDemo && (
        <div className="mt-6 rounded-[var(--radius-control)] border border-dashed border-warning/40 bg-warning/5 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-warning"><FlaskConical className="size-4" /> Demo горим</p>
          <p className="mt-1 text-xs text-muted">
            Backend API холбогдоогүй байна. Профайл болон Admin Panel-ийн загварыг харахын тулд demo хэрэглэгчээр орж болно. Өгөгдөл хадгалагдахгүй.
          </p>
          <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={startDemo}>
            Demo хэрэглэгчээр үзэх
          </Button>
        </div>
      )}

      <PrivacyNote />
    </AuthCard>
  );
}

export function PrivacyNote() {
  return (
    <p className="mt-6 flex items-start gap-2 text-xs text-muted">
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" />
      <span>
        Нууц үгийг зөвхөн Argon2 hash хэлбэрээр хадгална. Google / Discord нэвтрэлт OAuth 2.0-ээр хийгдэнэ. Нэвтэрснээр та{" "}
        <Link href="/terms" className="text-fg underline underline-offset-2 hover:text-accent">Үйлчилгээний нөхцөл</Link>,{" "}
        <Link href="/privacy" className="text-fg underline underline-offset-2 hover:text-accent">Нууцлалын бодлого</Link>-той танилцана.
      </span>
    </p>
  );
}

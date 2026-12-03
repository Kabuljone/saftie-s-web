import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { SocialIcon, socialLabels } from "@/components/shared/social-icon";
import { mainNav, siteConfig } from "@/lib/config";
import type { SocialLink } from "@/types";

export function SiteFooter({ socials }: { socials: SocialLink[] }) {
  return (
    <footer className="mt-auto border-t border-border bg-surface/40">
      <div className="container-x grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-muted">{siteConfig.description}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {socials.map((s) => (
              <a
                key={s.platform}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={socialLabels[s.platform]}
                className="flex size-10 items-center justify-center rounded-[var(--radius-control)] border border-border text-muted transition-colors hover:border-primary hover:text-fg"
              >
                <SocialIcon platform={s.platform} />
              </a>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-muted">Цэс</p>
          <ul className="grid grid-cols-2 gap-2 text-sm md:grid-cols-1">
            {mainNav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="text-muted hover:text-fg">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-muted">Хамтран ажиллах</p>
          <p className="text-sm text-muted">Sponsorship, хамтын ажиллагааны санал:</p>
          <a href={`mailto:business@${siteConfig.domain}`} className="mt-1 inline-block text-sm font-semibold text-accent hover:underline">
            business@{siteConfig.domain}
          </a>
          <p className="mt-5 text-sm text-muted">Community-д нэгдэж, giveaway-д оролцоорой.</p>
          <Link href="/login" className="mt-1 inline-block text-sm font-semibold text-fg hover:text-accent">
            Бүртгүүлэх →
          </Link>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-x flex flex-col gap-2 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>© {siteConfig.name}. Бүх эрх хуулиар хамгаалагдсан.</span>
            <Link href="/privacy" className="inline-flex min-h-6 items-center hover:text-fg hover:underline">Нууцлалын бодлого</Link>
            <Link href="/terms" className="inline-flex min-h-6 items-center hover:text-fg hover:underline">Үйлчилгээний нөхцөл</Link>
          </p>
          <p>Mobile Legends: Bang Bang нь Moonton-ий худалдааны тэмдэг. Энэ сайт албан ёсны холбоогүй.</p>
        </div>
      </div>
    </footer>
  );
}

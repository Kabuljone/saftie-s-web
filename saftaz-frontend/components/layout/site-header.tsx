"use client";

import { Bell, CalendarCheck, Check, Coins, LayoutDashboard, LogIn, LogOut, Menu, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "@/components/shared/avatar";
import { LiveBadge } from "@/components/shared/live-badge";
import { Logo } from "@/components/shared/logo";
import { ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { useCheckin } from "@/hooks/use-checkin";
import { usePoints } from "@/hooks/use-points";
import { useRealtime } from "@/hooks/use-realtime";
import { mainNav } from "@/lib/config";
import { cn, formatNumber } from "@/lib/utils";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Compact daily check-in entry for the user menu and the mobile drawer. */
function CheckinMenuItem({ onDone, className }: { onDone?: () => void; className?: string }) {
  const { status, pending, checkIn } = useCheckin();
  if (!status) return null;
  if (status.checkedInToday) {
    return (
      <p className={cn("flex items-center gap-2 text-muted", className)}>
        <Check className="size-4 text-accent" /> Өнөөдөр check-in хийсэн
      </p>
    );
  }
  return (
    <button
      onClick={() => {
        void checkIn();
        onDone?.();
      }}
      disabled={pending}
      className={cn("flex w-full items-center gap-2 text-left text-accent hover:bg-white/5 disabled:opacity-60", className)}
    >
      <CalendarCheck className="size-4" /> Өдрийн check-in (+{status.reward})
    </button>
  );
}

export function SiteHeader({ live: initialLive }: { live: boolean }) {
  const pathname = usePathname();
  const rt = useRealtime();
  const live = rt?.current.live ?? initialLive;
  const unread = rt?.unread ?? 0;
  const { balance } = usePoints();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const { user, loading, logout, hasRole } = useAuth();
  const menuRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [capsule, setCapsule] = useState<{ x: number; w: number } | null>(null);

  // Sliding glass capsule under the active nav item
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const update = () => {
      const active = nav.querySelector<HTMLElement>("a[aria-current=page]");
      setCapsule(active && active.offsetWidth ? { x: active.offsetLeft, w: active.offsetWidth } : null);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(nav);
    void document.fonts?.ready.then(update);
    return () => ro.disconnect();
  }, [pathname]);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menu]);

  const canAdmin = hasRole("ADMIN", "STREAMER");

  return (
    <header data-site-header className="sticky top-0 z-50 border-b border-border/80 bg-bg/80 backdrop-blur-xl">
      <div className="container-x flex h-16 items-center gap-4">
        <Link href="/" className="shrink-0" aria-label="SAFTAZ нүүр хуудас">
          <Logo />
        </Link>

        <nav ref={navRef} className="relative ml-4 hidden items-center gap-1 lg:flex" aria-label="Үндсэн цэс">
          <span
            aria-hidden="true"
            className="nav-capsule"
            style={{ width: capsule?.w ?? 0, transform: `translateX(${capsule?.x ?? 0}px)`, opacity: capsule ? 1 : 0 }}
          />
          {mainNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
              className={cn(
                "relative z-[1] rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive(pathname, item.href) ? "text-fg" : "text-muted hover:text-fg",
              )}
            >
              {item.label}
              {item.href === "/live" && live && <span className="absolute right-1 top-1.5 size-1.5 animate-live rounded-full bg-live" />}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link href="/live" className="hidden sm:block" aria-label="LIVE хуудас">
            <LiveBadge live={live} />
          </Link>

          {!loading && !user && (
            <ButtonLink href="/login" size="sm" className="hidden sm:inline-flex">
              <LogIn /> Нэвтрэх
            </ButtonLink>
          )}

          {user && balance !== null && (
            <Link
              href="/profile"
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-sm font-semibold tabular-nums hover:border-accent/60"
              aria-label={`Миний оноо: ${formatNumber(balance)}`}
            >
              <Coins className="size-4 text-accent" /> {formatNumber(balance)}
            </Link>
          )}

          {user && (
            <Link
              href="/profile#notifications"
              className="relative inline-flex size-11 items-center justify-center rounded-full text-muted hover:bg-white/5 hover:text-fg"
              aria-label={unread > 0 ? `Мэдэгдэл, ${unread} уншаагүй` : "Мэдэгдэл"}
            >
              <Bell className="size-5" />
              {unread > 0 && (
                <span className="absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-live px-1 text-[10px] font-bold leading-4 text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
          )}

          {user && (
            <div className="relative hidden sm:block" ref={menuRef}>
              <button
                onClick={() => setMenu((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-3 text-sm font-medium hover:border-primary/60"
                aria-expanded={menu}
              >
                <Avatar name={user.username} src={user.avatarUrl} className="size-7 ring-0" />
                <span className="max-w-28 truncate">{user.username}</span>
              </button>
              {menu && (
                <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-[var(--radius-control)] border border-border bg-surface p-1 shadow-xl">
                  <Link href="/profile" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/5">
                    <UserIcon className="size-4" /> Миний профайл
                  </Link>
                  <CheckinMenuItem onDone={() => setMenu(false)} className="rounded-lg px-3 py-2 text-sm" />
                  {canAdmin && (
                    <Link href="/admin" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/5">
                      <LayoutDashboard className="size-4" /> Admin Panel
                    </Link>
                  )}
                  <button
                    onClick={() => {
                      setMenu(false);
                      void logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-live hover:bg-white/5"
                  >
                    <LogOut className="size-4" /> Гарах
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => setOpen(true)}
            className="inline-flex size-11 items-center justify-center rounded-lg text-fg hover:bg-white/5 lg:hidden"
            aria-label="Цэс нээх"
          >
            <Menu className="size-6" />
          </button>
        </div>
      </div>

      <Dialog open={open} onClose={() => setOpen(false)} title="Цэс" side="right">
        <div className="flex flex-col gap-1 p-3">
          <div className="mb-2 px-2">
            <LiveBadge live={live} />
          </div>
          {mainNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={cn(
                "rounded-[var(--radius-control)] px-4 py-3 text-base font-medium",
                isActive(pathname, item.href) ? "bg-primary/15 text-fg" : "text-muted hover:bg-white/5 hover:text-fg",
              )}
            >
              {item.label}
            </Link>
          ))}
          <div className="my-3 h-px bg-border" />
          {user ? (
            <>
              <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-[var(--radius-control)] px-4 py-3 hover:bg-white/5">
                <Avatar name={user.username} src={user.avatarUrl} className="size-8" /> {user.username}
              </Link>
              <CheckinMenuItem onDone={() => setOpen(false)} className="rounded-[var(--radius-control)] px-4 py-3" />
              {canAdmin && (
                <Link href="/admin" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-[var(--radius-control)] px-4 py-3 text-muted hover:bg-white/5 hover:text-fg">
                  <LayoutDashboard className="size-5" /> Admin Panel
                </Link>
              )}
              <button
                onClick={() => {
                  setOpen(false);
                  void logout();
                }}
                className="flex items-center gap-3 rounded-[var(--radius-control)] px-4 py-3 text-left text-live hover:bg-white/5"
              >
                <LogOut className="size-5" /> Гарах
              </button>
            </>
          ) : (
            <ButtonLink href="/login" onClick={() => setOpen(false)} size="lg" className="mx-1">
              <LogIn /> Нэвтрэх / Бүртгүүлэх
            </ButtonLink>
          )}
        </div>
      </Dialog>
    </header>
  );
}

"use client";

import { LayoutDashboard, LogIn, LogOut, Menu, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/shared/avatar";
import { LiveBadge } from "@/components/shared/live-badge";
import { Logo } from "@/components/shared/logo";
import { ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { mainNav } from "@/lib/config";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function SiteHeader({ live }: { live: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const { user, loading, logout, hasRole } = useAuth();
  const menuRef = useRef<HTMLDivElement>(null);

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
    <header className="sticky top-0 z-50 border-b border-border/80 bg-bg/80 backdrop-blur-xl">
      <div className="container-x flex h-16 items-center gap-4">
        <Link href="/" className="shrink-0" aria-label="SAFTAZ нүүр хуудас">
          <Logo />
        </Link>

        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Үндсэн цэс">
          {mainNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive(pathname, item.href) ? "text-fg" : "text-muted hover:text-fg",
              )}
            >
              {item.label}
              {item.href === "/live" && live && <span className="absolute right-1 top-1.5 size-1.5 animate-live rounded-full bg-live" />}
              {isActive(pathname, item.href) && (
                <span className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-gradient-to-r from-primary to-accent" />
              )}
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
            className="rounded-lg p-2 text-fg hover:bg-white/5 lg:hidden"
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

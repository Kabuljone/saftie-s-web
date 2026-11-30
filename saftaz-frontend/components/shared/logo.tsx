import { cn } from "@/lib/utils";

/** Original SAFTAZ mark: a stylised "S" bolt inside a hex badge. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-8", className)} aria-hidden="true">
      <defs>
        <linearGradient id="saftaz-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7654D9" />
          <stop offset="1" stopColor="#38D9A9" />
        </linearGradient>
      </defs>
      <path d="M20 2 36 11v18L20 38 4 29V11Z" fill="url(#saftaz-g)" />
      <path d="M20 5.5 33 13v14l-13 7.5L7 27V13Z" fill="#0B0B12" />
      <path d="M26.5 12.5h-9.2l-4.3 7.2h6.6l-3.3 7.8 10.2-10h-6.2l6.2-5Z" fill="url(#saftaz-g)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-display text-lg font-bold tracking-[0.12em]">SAFTAZ</span>
    </span>
  );
}

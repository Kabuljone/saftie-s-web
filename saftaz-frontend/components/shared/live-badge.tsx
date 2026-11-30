import { cn } from "@/lib/utils";

export function LiveBadge({ live, className, viewers }: { live: boolean; className?: string; viewers?: number }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider",
        live ? "bg-live text-white shadow-[0_0_24px_-4px_rgb(239_68_68/0.8)]" : "bg-white/10 text-muted",
        className,
      )}
    >
      <span className={cn("size-2 rounded-full", live ? "animate-live bg-white" : "bg-muted")} />
      {live ? "LIVE" : "OFFLINE"}
      {live && viewers !== undefined && (
        <span className="font-semibold normal-case tracking-normal opacity-90">· {viewers.toLocaleString("en-US")} үзэж байна</span>
      )}
    </span>
  );
}

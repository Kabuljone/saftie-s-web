import { Ghost } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({ title, description, className, children }: { title: string; description?: string; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-border px-6 py-14 text-center", className)}>
      <Ghost className="mb-3 size-8 text-muted" />
      <p className="font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

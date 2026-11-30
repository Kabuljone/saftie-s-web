import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold [&_svg]:size-3.5",
  {
    variants: {
      variant: {
        default: "bg-primary/15 text-[#b9a6ff] ring-1 ring-inset ring-primary/30",
        accent: "bg-accent/15 text-accent ring-1 ring-inset ring-accent/30",
        live: "bg-live text-white",
        muted: "bg-white/5 text-muted ring-1 ring-inset ring-white/10",
        warning: "bg-warning/15 text-warning ring-1 ring-inset ring-warning/30",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PageMeta } from "@/types";

export function Pagination({ meta, onChange }: { meta: PageMeta; onChange: (page: number) => void }) {
  if (meta.totalPages <= 1) return null;
  return (
    <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Хуудаслалт">
      <Button variant="secondary" size="sm" disabled={meta.page <= 1} onClick={() => onChange(meta.page - 1)}>
        <ChevronLeft /> Өмнөх
      </Button>
      <span className="text-sm text-muted tabular-nums">
        {meta.page} / {meta.totalPages}
      </span>
      <Button variant="secondary" size="sm" disabled={meta.page >= meta.totalPages} onClick={() => onChange(meta.page + 1)}>
        Дараах <ChevronRight />
      </Button>
    </nav>
  );
}

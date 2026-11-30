"use client";

import { Lock } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import type { Role } from "@/types";

/** Client-side gate. Real authorization is enforced by the API (RBAC); this only shapes the UI. */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="container-x space-y-4 py-12">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (!user) {
    return (
      <div className="container-x flex flex-col items-center py-24 text-center">
        <Lock className="size-10 text-muted" />
        <h1 className="mt-4 text-2xl font-bold">Нэвтрэх шаардлагатай</h1>
        <p className="mt-2 text-muted">Энэ хуудсыг үзэхийн тулд нэвтэрнэ үү.</p>
        <ButtonLink href="/login" className="mt-6">Нэвтрэх</ButtonLink>
      </div>
    );
  }
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container-x flex flex-col items-center py-24 text-center">
        <Lock className="size-10 text-live" />
        <h1 className="mt-4 text-2xl font-bold">Хандах эрхгүй</h1>
        <p className="mt-2 text-muted">Энэ хэсэг зөвхөн Admin болон Streamer эрхтэй хэрэглэгчдэд нээлттэй.</p>
        <ButtonLink href="/" variant="secondary" className="mt-6">Нүүр хуудас руу буцах</ButtonLink>
      </div>
    );
  }
  return <>{children}</>;
}

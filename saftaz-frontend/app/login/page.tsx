import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginPanel } from "@/components/auth/login-panel";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Нэвтрэх",
  description: "Google эсвэл Discord-оор SAFTAZ-д нэвтэрч community-д нэгдээрэй.",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <section className="relative flex min-h-[calc(100dvh-4rem)] items-center justify-center overflow-hidden px-4 py-12">
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      <div className="absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 rounded-full bg-primary/30 blur-[120px]" />
      <Suspense fallback={<Skeleton className="h-[28rem] w-full max-w-md" />}>
        <LoginPanel />
      </Suspense>
    </section>
  );
}

import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { RequireAuth } from "@/components/shared/require-auth";

export const metadata: Metadata = {
  title: "Admin Panel",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <RequireAuth roles={["ADMIN", "STREAMER"]}>
      <AdminShell />
    </RequireAuth>
  );
}

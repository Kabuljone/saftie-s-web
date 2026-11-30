import type { Metadata } from "next";
import { ProfileView } from "@/components/profile/profile-view";
import { RequireAuth } from "@/components/shared/require-auth";

export const metadata: Metadata = {
  title: "Миний профайл",
  robots: { index: false },
};

export default function ProfilePage() {
  return (
    <RequireAuth>
      <ProfileView />
    </RequireAuth>
  );
}

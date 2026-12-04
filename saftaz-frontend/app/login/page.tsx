import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { LoginPanel } from "@/components/auth/login-panel";

export const metadata: Metadata = {
  title: "Нэвтрэх",
  description: "И-мэйл, Google эсвэл Discord-оор SAFTAZ-д нэвтэрч community-д нэгдээрэй.",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <AuthPage>
      <LoginPanel />
    </AuthPage>
  );
}

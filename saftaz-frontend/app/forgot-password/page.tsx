import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { ForgotPanel } from "@/components/auth/forgot-panel";

export const metadata: Metadata = {
  title: "Нууц үг сэргээх",
  description: "SAFTAZ бүртгэлийн нууц үгээ и-мэйлээр ирсэн кодоор шинэчлэх.",
  robots: { index: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthPage>
      <ForgotPanel />
    </AuthPage>
  );
}

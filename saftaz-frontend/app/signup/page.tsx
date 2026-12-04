import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { SignupPanel } from "@/components/auth/signup-panel";

export const metadata: Metadata = {
  title: "Бүртгүүлэх",
  description: "И-мэйлээр SAFTAZ-д бүртгүүлж оноо цуглуулаад giveaway-д оролцоорой.",
  robots: { index: false },
};

export default function SignupPage() {
  return (
    <AuthPage>
      <SignupPanel />
    </AuthPage>
  );
}

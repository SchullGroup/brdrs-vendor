import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/auth-frame";
import { ChangePasswordForm } from "@/components/auth/change-password-form";

export const metadata: Metadata = { title: "Choose a new password · BRDRS Vendor" };

export default function Page() {
  return (
    <AuthFrame>
      <ChangePasswordForm />
    </AuthFrame>
  );
}

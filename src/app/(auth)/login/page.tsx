import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in · BRDRS Vendor" };

export default function Page() {
  return <LoginForm />;
}

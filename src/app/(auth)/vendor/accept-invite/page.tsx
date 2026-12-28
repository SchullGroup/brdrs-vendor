import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFrame } from "@/components/auth/auth-frame";
import { AcceptInviteForm } from "@/components/auth/accept-invite-form";

export const metadata: Metadata = { title: "Join your team · BRDRS Vendor" };

// The path is fixed by BRDRS-BACKEND's invitation email: {VENDOR_PORTAL_URL}/vendor/accept-invite?token=…
// The token is a search param, so the form reads it in the browser (Cache Components).
export default function Page() {
  return (
    <AuthFrame>
      <Suspense fallback={null}>
        <AcceptInviteForm />
      </Suspense>
    </AuthFrame>
  );
}

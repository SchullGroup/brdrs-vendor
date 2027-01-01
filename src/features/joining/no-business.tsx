"use client";
/* Signed in with no business left to open: the last one was closed or handed over. Their sign-in opens its
   statements and nothing else, so AuthGate shows this in place of the portal. */
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Btn } from "@/kit/kit";
import { signOut } from "@/lib/api/auth";
import type { VendorMe } from "@/lib/api/me";
import { Past } from "./all";
import { JoinTop } from "./parts";

export function NoBusiness({ user }: { user?: VendorMe["user"] }) {
  const router = useRouter(), queries = useQueryClient();
  return (
    <div className="j-root k-canvas">
      <JoinTop><Btn kind="soft" small onClick={() => { signOut(); queries.clear(); router.replace("/login"); }}>Sign out</Btn></JoinTop>
      <main className="j-wrap grid content-start gap-10 py-10">
        <header className="j-title"><h1 tabIndex={-1}>{user?.firstName ? `Hello, ${user.firstName}` : "Hello"}</h1><p>You don&apos;t have a business open on BRDRS now. The statements from before are still yours.</p></header>
        <Past />
        <div><Btn to="/join">List a business</Btn></div>
      </main>
    </div>
  );
}

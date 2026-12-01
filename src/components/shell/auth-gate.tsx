"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { signOut } from "@/lib/api/auth";
import { ApiError, errorMessage, isPasswordChangeRequired } from "@/lib/api/client";
import { MeContext, meQuery } from "@/lib/api/me";
import { useSession } from "@/lib/api/session";
import { setWorkspace, useWorkspace } from "@/lib/api/workspace";

// Renders the portal once the user is signed in and /vendor/me has loaded.
export function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useSession();
  const me = useQuery({ ...meQuery, enabled: Boolean(session) && !session?.mustChangePassword });
  const mustChangePassword = Boolean(session?.mustChangePassword) || isPasswordChangeRequired(me.error);
  const { vendorId } = useWorkspace();
  // The picked vendor is no longer one of the user's (removed, or suspended): go back to their default.
  const pickedVendorRefused =
    Boolean(vendorId) && me.error instanceof ApiError && me.error.status === 403 && !mustChangePassword;

  useEffect(() => {
    if (session === null) router.replace("/login");
    else if (mustChangePassword) router.replace("/change-password");
  }, [session, mustChangePassword, router]);

  useEffect(() => {
    if (!pickedVendorRefused) return;
    setWorkspace({ vendorId: null, branchId: null });
    me.refetch();
  }, [pickedVendorRefused, me]);

  if (me.data) return <MeContext value={me.data}>{children}</MeContext>;

  // 403s land here too: no vendor membership, or the vendor is suspended.
  if (me.error && session && !mustChangePassword && !pickedVendorRefused) {
    return (
      <div role="alert" className="m-auto max-w-sm px-6 text-center">
        <p className="font-semibold">We couldn&apos;t open your vendor account</p>
        <p className="mt-2 text-[15px] text-muted">{errorMessage(me.error, "Something went wrong. Try again.")}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => me.refetch()}
            className="rounded-md bg-brand px-4 py-2.5 text-[15px] font-medium text-white hover:bg-brand/90"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => {
              signOut();
              queryClient.clear();
            }}
            className="rounded-md border border-line px-4 py-2.5 text-[15px] font-medium hover:bg-subtle"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <p role="status" className="m-auto text-[15px] text-muted">
      Loading…
    </p>
  );
}

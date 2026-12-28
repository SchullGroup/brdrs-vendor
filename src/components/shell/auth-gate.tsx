"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Btn, Empty, Loading } from "@/kit/kit";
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
      <div role="alert" className="m-auto max-w-lg px-6">
        <Empty
          mood="oops"
          title="We couldn’t open your vendor account"
          actions={
            <>
              <Btn busy={me.isFetching} onClick={() => me.refetch()}>Try again</Btn>
              <Btn
                kind="soft"
                onClick={() => {
                  signOut();
                  queryClient.clear();
                }}
              >
                Sign out
              </Btn>
            </>
          }
        >
          {errorMessage(me.error, "Something went wrong. Try again.")}
        </Empty>
      </div>
    );
  }

  return (
    <div className="m-auto">
      <Loading>Opening your portal…</Loading>
    </div>
  );
}

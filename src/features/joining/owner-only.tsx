"use client";
import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Btn, Outcome } from "@/kit/kit";
import { useMe } from "@/lib/api/me";
import { findBusiness, useBusinesses, type Business } from "./businesses";

/** TODO(backend): the server must refuse these too. This only explains why. */
export function OwnerOnly({ to, children }: { to: string; children: ReactNode }) {
  const { staff } = useMe(), show = useSearchParams().get("show");
  if (staff.role === "OWNER" && show !== "not-owner") return children;
  return <Outcome mood="lost" title="This one's for the owner" actions={<Btn kind="soft" to="/">Back to overview</Btn>}>Only an owner can {to}. Ask them to do it, or to make you an owner too.</Outcome>;
}

/** Finds the business named in the address, or says it isn't there. */
export function WithBusiness({ children }: { children: (b: Business, list: Business[]) => ReactNode }) {
  const list = useBusinesses(), b = findBusiness(list, useSearchParams().get("id"));
  return b ? children(b, list) : <Outcome mood="lost" title="We can't find that business" actions={<Btn to="/businesses">See your businesses</Btn>}>It may have been removed, or handed to someone else.</Outcome>;
}

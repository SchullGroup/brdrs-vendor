"use client";
import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Btn, Outcome } from "@/kit/kit";
import { useBusinessRows } from "@/lib/api/businesses";
import { useMe } from "@/lib/api/me";
import { LIVE } from "@/lib/live";
import { Ready } from "@/features/selling/ui";
import { findBusiness, ownsOne, useBusinesses, type Business } from "./businesses";

/** BRDRS refuses these too. This only explains why. `of` is for one business: owning another doesn't count. */
export function OwnerOnly({ to, of, children }: { to: string; of?: string | null; children: ReactNode }) {
  const { staff } = useMe(), show = useSearchParams().get("show"), rows = useBusinessRows(), list = useBusinesses();
  const owner = LIVE ? (of ? findBusiness(list, of)?.role === "OWNER" : ownsOne(list)) : staff.role === "OWNER" && show !== "not-owner";
  return <Ready what="your businesses" query={rows}>{owner || (LIVE && of && !findBusiness(list, of)) ? children : <Outcome mood="lost" title="This one's for the owner" actions={<Btn kind="soft" to="/">Back to overview</Btn>}>Only an owner can {to}. Ask them to do it, or to make you an owner too.</Outcome>}</Ready>;
}

/** Finds the business named in the address, or says it isn't there. */
export function WithBusiness({ children }: { children: (b: Business, list: Business[]) => ReactNode }) {
  const rows = useBusinessRows(), list = useBusinesses(), b = findBusiness(list, useSearchParams().get("id"));
  return <Ready what="your businesses" query={rows}>{b ? children(b, list) : <Outcome mood="lost" title="We can't find that business" actions={<Btn to="/businesses">See your businesses</Btn>}>It may have been removed, or handed to someone else.</Outcome>}</Ready>;
}

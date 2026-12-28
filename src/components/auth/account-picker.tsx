"use client";

import { useRouter } from "next/navigation";
import { SignInDoors } from "@/kit/SignIn";

// The organizer app (BRDRS-Organizer), which runs group trips and events.
const organizerUrl = (process.env.NEXT_PUBLIC_ORGANIZER_LOGIN_URL || "https://brdrs-organizer.vercel.app").replace(/\/(login)?$/, "");

// Where a business applies to sell on BRDRS.
export const partnerSignupUrl = process.env.NEXT_PUBLIC_VENDOR_SIGNUP || "/join";

// Vendors go on to this app's sign-in page; organizers leave for the organizer app's.
export function AccountPicker() {
  const router = useRouter();
  return (
    <SignInDoors
      first="business"
      hrefs={{ business: "/login", trips: `${organizerUrl}/login`, events: `${organizerUrl}/login?as=events` }}
      joinHref={partnerSignupUrl}
      teamHref="https://admin.brdrs.app"
      onPick={(door) => {
        if (door !== "business") return false;
        router.push("/login");
        return true;
      }}
    />
  );
}

import { redirect } from "next/navigation";

// What a business sells has one home now: its rooms, menu or trips are inside each listing.
export default function Page() {
  redirect("/listings");
}

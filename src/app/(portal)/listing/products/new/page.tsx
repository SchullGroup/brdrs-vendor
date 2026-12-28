import { redirect } from "next/navigation";

// Rooms, menus and trips are added inside a listing.
export default function Page() {
  redirect("/listings/new");
}

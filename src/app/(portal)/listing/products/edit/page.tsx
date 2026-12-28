import { redirect } from "next/navigation";

// Prices and stock are changed inside each listing.
export default function Page() {
  redirect("/listings");
}

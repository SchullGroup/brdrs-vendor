import { redirect } from "next/navigation";

// Reviews have one home. Old links and emails still land there.
export default function Page() {
  redirect("/reputation");
}

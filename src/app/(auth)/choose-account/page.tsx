import type { Metadata } from "next";
import { AccountPicker } from "@/components/auth/account-picker";

export const metadata: Metadata = { title: "Choose account · BRDRS Vendor" };

export default function Page() {
  return <AccountPicker />;
}

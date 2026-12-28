import { ArrowLeft } from "lucide-react";
import { ListingTabs } from "@/components/listing/tabs";
import { KitLink } from "@/kit/link";

export default function ListingLayout({ children }: LayoutProps<"/listing">) {
  return (
    <>
      <KitLink to="/listings" className="k-back mb-3"><ArrowLeft aria-hidden />Listings</KitLink>
      <ListingTabs />
      <div className="mt-7">{children}</div>
    </>
  );
}

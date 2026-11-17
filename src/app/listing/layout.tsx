import { ListingTabs } from "@/components/listing/tabs";

export default function ListingLayout({ children }: LayoutProps<"/listing">) {
  return (
    <>
      <ListingTabs />
      <div className="mt-7">{children}</div>
    </>
  );
}

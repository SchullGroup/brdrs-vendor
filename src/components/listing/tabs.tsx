import { SectionTabs } from "@/components/shell/section-tabs";

const tabs = [
  { href: "/listing", label: "Profile" },
  { href: "/listing/photos", label: "Photos & amenities" },
  { href: "/listing/products", label: "Products & pricing" },
  { href: "/listing/locations", label: "Locations" },
  { href: "/listing/cms", label: "Discovery" }, // no design: the backend's /vendor/cms
  { href: "/listing/verification", label: "Verification" },
  { href: "/listing/preview", label: "Preview" },
];

export function ListingTabs() {
  return <SectionTabs label="Listing" tabs={tabs} />;
}

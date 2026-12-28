import { SectionTabs } from "@/components/shell/section-tabs";

// The business itself. What it sells lives at /listings, which /listing/products now opens.
const tabs = [
  { href: "/listing", label: "Details" },
  { href: "/listing/photos", label: "Photos and facilities" },
  { href: "/listing/locations", label: "Locations" },
  { href: "/listing/verification", label: "Documents" },
  { href: "/listing/cms", label: "City guides" }, // the backend's /vendor/cms
  { href: "/listing/preview", label: "Preview" },
];

export function ListingTabs() {
  return <SectionTabs label="Business profile" tabs={tabs} />;
}

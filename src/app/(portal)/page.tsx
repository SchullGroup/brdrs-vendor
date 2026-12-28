import { OverviewContent } from "@/components/overview/overview-content";
import { OverviewSubtitle } from "@/components/overview/subtitle";
import { Btn, Page } from "@/kit/kit";

export default function OverviewPage() {
  return (
    <Page title="Overview" intro={<OverviewSubtitle />} actions={<Btn kind="soft" to="/bookings">View bookings</Btn>}>
      <OverviewContent />
    </Page>
  );
}

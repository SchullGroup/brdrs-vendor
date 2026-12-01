import { PhotosAmenities } from "@/components/listing/photos-amenities";
import { ViewOnly } from "@/components/shell/access";

export default function Page() {
  return (
    <ViewOnly area="LISTING" min="EDIT">
      <PhotosAmenities />
    </ViewOnly>
  );
}

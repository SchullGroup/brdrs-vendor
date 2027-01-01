"use client";
import { Btn, FormAlert, Page } from "@/kit/kit";
import { useKitGo } from "@/kit/go";
import { useListingRows } from "@/lib/api/listings";
import { LIVE } from "@/lib/live";
import { useSaving } from "@/lib/saving";
import { Photo, Ready } from "../ui";
import { useCurrentBranch } from "@/lib/api/me";
import { COUNTRIES } from "../lib";
import type { Kind } from "./model";
import { useListings, useStartListing } from "./store";
import { DraftRows } from "./DraftRows";

const TILES: { kind: Kind; sub?: string; name: string; note: string; pic: string; size: string }[] = [
  { kind: "stay", name: "A place to stay", note: "Hotel rooms, a villa, an apartment or one good spare room", pic: "pic:treeVilla", size: "w7" },
  { kind: "experience", name: "An experience", note: "Tours, classes and day trips", pic: "pic:beachDrums", size: "w5" },
  { kind: "experience", sub: "Event", name: "An event", note: "Parties, fetes, concerts and suppers", pic: "pic:blockParty", size: "w5" },
  { kind: "restaurant", name: "A restaurant", note: "Your menu, tables and sittings", pic: "pic:supper", size: "w7" },
  { kind: "transport", name: "Rides", note: "Airport pickup, cars, drivers and boats", pic: "pic:roadDay", size: "w4" },
  { kind: "shop", name: "A shop", note: "Fashion, art, Carnival wear and things to take home", pic: "pic:carnivalRoad", size: "w4" },
  { kind: "experience", sub: "Beauty and wellness", name: "Beauty and wellness", note: "Hair, make-up, massage and spa days", pic: "pic:goldCarnival", size: "w4" },
];

export function NewListingPage() {
  const go = useKitGo(), begin = useStartListing(), { busy, error, run } = useSaving(), rows = useListingRows(), drafts = useListings().filter((l) => l.status === "draft");
  // Start where the business is, so most people never have to change it.
  const city = useCurrentBranch()?.city, home = COUNTRIES.find((c) => c.cities.some((x) => x.name === city));
  // Connected, BRDRS works that out from the branch.
  const start = (kind: Kind, sub?: string) => {
    if (!busy) void run(async () => go(`/listings/setup?id=${await begin(kind, { ...(sub && { sub }), ...(!LIVE && home && city && { country: home.name, city }) })}`));
  };
  return (
    <Ready what="your listings" area="LISTING" level="EDIT" query={rows}>
      <Page back={{ to: "/listings", label: "Listings" }} title="What are you listing?" intro="Pick the closest one. The questions that follow are made for it, and everything saves as you go.">
        <FormAlert message={error} />
        <div className="sell-mosaic" aria-busy={busy || undefined}>
          {TILES.map((t) => (
            <button key={t.name} type="button" className={`k-tile ${t.size}`} onClick={() => start(t.kind, t.sub)} aria-label={`${t.name}. ${t.note}`}>
              <Photo src={t.pic} /><h3>{t.name}</h3><p>{t.note}</p>
            </button>
          ))}
        </div>
        {drafts.length > 0 && <DraftRows drafts={drafts} />}
        <p className="k-soft">Got a long list already? <Btn kind="ghost" small className="ml-2" to="/join/import">Import it from a file</Btn></p>
      </Page>
    </Ready>
  );
}

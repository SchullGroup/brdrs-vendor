"use client";
import type { ReactNode } from "react";
import { ArrowLeft, Eye, Pencil } from "lucide-react";
import { Btn, Empty, NavTabs, Page, Status } from "@/kit/kit";
import { KitLink } from "@/kit/link";
import { Editable, ViewOnlyNote } from "@/components/shell/access";
import { useWholeListing } from "@/lib/api/listings";
import { useCan, type AccessLevelCode } from "@/lib/api/me";
import { useParam } from "../lib";
import { Photo, Ready } from "../ui";
import { kindName, placeOf, STATUS, type Listing } from "./model";
import { titleOf, useListing } from "./store";

/** Finds the listing in the address, or says it can't be found. */
export function WithListing({ children, level }: { children: (l: Listing) => ReactNode; level?: AccessLevelCode }) {
  const id = useParam("id"), l = useListing(id), query = useWholeListing(id);
  return <Ready what="this listing" area="LISTING" level={level} query={query}>{l ? children(l) : <Page back={{ to: "/listings", label: "Listings" }} title="Listing"><Empty mood="lost" title="We can’t find that listing" actions={<Btn to="/listings">See all listings</Btn>}>It may have been deleted, or belong to another business.</Empty></Page>}</Ready>;
}

/** The top of every page about one live listing. */
export function ListingFrame({ l, page, children }: { l: Listing; page: "manage" | "calendar" | "pricing" | "policy"; children: ReactNode }) {
  const to = (p: string) => `/listings/${p}?id=${l.id}`, s = STATUS[l.status], can = useCan()("LISTING", "EDIT") && l.status !== "removed";
  return (
    <div className="k-page">
      <header className="sell-top">
        <KitLink to="/listings" className="k-back"><ArrowLeft aria-hidden />Listings</KitLink>
        <div>
          {l.photos[0] && <Photo src={l.photos[0].src} />}
          <div className="tx"><h1 tabIndex={-1}>{titleOf(l)}</h1><p>{kindName(l)}{placeOf(l) && ` in ${placeOf(l)}`}</p></div>
          <Status tone={s.tone}>{s.name}</Status>
          <div className="k-acts"><Btn small kind="soft" to={to("preview")}><Eye aria-hidden className="size-4" />See it as a traveller</Btn>{can && <Btn small kind="soft" to={`/listings/setup?id=${l.id}`}><Pencil aria-hidden className="size-4" />Edit</Btn>}</div>
        </div>
      </header>
      <NavTabs label="This listing" path={to(page)} items={[{ to: to("manage"), name: "Overview" }, { to: to("calendar"), name: "Calendar" }, { to: to("pricing"), name: "Prices" }, { to: to("policy"), name: "Cancellation" }]} />
      <ViewOnlyNote area="LISTING" min="EDIT" />
      {/* Moving through the months changes nothing, so the calendar only holds back its own controls. */}
      {page === "calendar" ? children : <Editable area="LISTING" min="EDIT">{children}</Editable>}
    </div>
  );
}

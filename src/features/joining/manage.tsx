"use client";
import { ArrowRightLeft, Trash2, Users } from "lucide-react";
import { Avatar, Btn, Lines, Page, RowLink, Status } from "@/kit/kit";
import { useTransferActions } from "@/lib/api/businesses";
import { LIVE } from "@/lib/live";
import { tap } from "@/lib/saving";
import { useOpenBusiness } from "./all";
import { Banner, hasNews } from "./banner";
import { lookOf, placeOf, setMoving, type Business } from "./businesses";
import { countryOf, moneyName, typeOf } from "./data";
import { WithBusiness } from "./owner-only";
import { Photo } from "./parts";
import { usePeople } from "./people";
import { ROLES } from "./together";
import { toast } from "@/kit/toast";

export const Manage = () => <WithBusiness>{(b) => <One b={b} />}</WithBusiness>;

function One({ b }: { b: Business }) {
  const owner = !LIVE || b.role === "OWNER", money = !LIVE || b.role !== "FRONT_DESK", open = useOpenBusiness(), people = usePeople(owner).filter((p) => (p.roles[b.id] ?? "none") !== "none"), c = countryOf(b.country), { cancel } = useTransferActions(b.id);
  const keep = () => (LIVE ? tap(() => cancel(b.moving!.id!), "Transfer cancelled") : (setMoving(b.id, undefined), toast("Transfer cancelled")));
  return (
    <Page>
      <div className="j-cover"><Photo src={b.img} sizes="(max-width: 1023px) 100vw, 1160px" eager /><div className="mb-3"><Status tone={lookOf(b).tone}>{lookOf(b).label}</Status></div><h1 tabIndex={-1}>{b.name}</h1><p>{typeOf(b.type).name}{placeOf(b) && ` in ${placeOf(b)}`}</p></div>
      {hasNews(b) && <Banner name={b.name} standing={b.standing} id={b.id} owner={owner} />}
      {b.moving && <div className="flex flex-wrap items-center justify-between gap-4 rounded-(--r) bg-(--surface) p-5"><p><b className="font-bold">Waiting for {b.moving.name} to accept</b><br /><span className="k-soft">Until then, {b.name} is still yours.</span></p><Btn kind="soft" small onClick={() => void keep()}>Cancel the transfer</Btn></div>}
      <div className="k-acts"><Btn onClick={() => open(b.id)}>Open in the portal</Btn><Btn kind="soft" onClick={() => open(b.id, "/listings")}>Its listings</Btn>{money && <Btn kind="soft" to="/businesses?view=statements">Its statements</Btn>}</div>
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <section><h2 className="k-h2 mb-3">The details</h2><Lines rows={[{ label: "Based in", value: placeOf(b) || "Not added yet" }, ...(!LIVE || c.route === "direct" && b.country ? [{ label: "Paid in", value: moneyName(c.money) }] : []), ...(money ? [{ label: "Paid to", value: b.paid || "No account yet" }] : []), { label: "Standing with BRDRS", value: lookOf(b).label }]} /></section>
        {owner && <section><h2 className="k-h2 mb-1">Who can get in</h2><div className="j-links">{people.map((p) => <RowLink key={p.id} icon={<Avatar name={p.name} />} title={p.you ? `${p.name} (you)` : p.name} note={p.invited ? "Invited, hasn't joined yet" : p.email} end={<span className="k-soft">{ROLES.find((r) => r.id === p.roles[b.id])?.name}</span>} />)}<RowLink to="/businesses/team" icon={<Users aria-hidden className="mx-2 size-6 text-(--ink)" />} title="Change who can get in" /></div></section>}
      </div>
      {owner && <section className="max-w-3xl"><h2 className="k-h2 mb-1">Moving on</h2><div className="j-links">
        {!b.moving && <RowLink to={`/businesses/transfer?id=${b.id}`} icon={<ArrowRightLeft aria-hidden className="size-6 text-(--ink)" />} title="Transfer to a new owner" note="Bookings, reviews and photos go with it." />}
        <RowLink {...(LIVE ? { onClick: () => open(b.id, "/settings/close") } : { to: `/businesses/remove?id=${b.id}` })} icon={<Trash2 aria-hidden className="size-6 text-(--bad)" />} title="Remove from BRDRS" note="Close it for good. Your other businesses stay." />
      </div></section>}
    </Page>
  );
}

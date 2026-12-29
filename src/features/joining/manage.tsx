"use client";
import { ArrowRightLeft, Trash2, Users } from "lucide-react";
import { Avatar, Btn, Lines, Page, RowLink, Status } from "@/kit/kit";
import { useOpenBusiness } from "./all";
import { Banner } from "./banner";
import { LOOK, setMoving, type Business } from "./businesses";
import { countryOf, moneyName, typeOf } from "./data";
import { WithBusiness } from "./owner-only";
import { Photo } from "./parts";
import { usePeople } from "./people";
import { ROLES } from "./together";
import { toast } from "@/kit/toast";

export const Manage = () => <WithBusiness>{(b) => <One b={b} />}</WithBusiness>;

function One({ b }: { b: Business }) {
  const open = useOpenBusiness(), people = usePeople().filter((p) => (p.roles[b.id] ?? "none") !== "none"), c = countryOf(b.country);
  return (
    <Page>
      <div className="j-cover"><Photo src={b.img} sizes="(max-width: 1023px) 100vw, 1160px" eager /><div className="mb-3"><Status tone={LOOK[b.standing].tone}>{LOOK[b.standing].label}</Status></div><h1 tabIndex={-1}>{b.name}</h1><p>{typeOf(b.type).name} in {b.city}, {c.name}</p></div>
      <Banner name={b.name} standing={b.standing} id={b.id} />
      {b.moving && <div className="flex flex-wrap items-center justify-between gap-4 rounded-(--r) bg-(--surface) p-5"><p><b className="font-bold">Waiting for {b.moving.name} to accept</b><br /><span className="k-soft">Until then, {b.name} is still yours.</span></p><Btn kind="soft" small onClick={() => { setMoving(b.id, undefined); toast("Transfer cancelled"); }}>Cancel the transfer</Btn></div>}
      <div className="k-acts"><Btn onClick={() => open(b.id)}>Open in the portal</Btn><Btn kind="soft" onClick={() => open(b.id, "/listings")}>Its listings</Btn><Btn kind="soft" to="/businesses?view=statements">Its statements</Btn></div>
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <section><h2 className="k-h2 mb-3">The details</h2><Lines rows={[{ label: "Based in", value: `${b.city}, ${c.name}` }, { label: "Paid in", value: moneyName(c.money) }, { label: "Paid to", value: b.paid }, { label: "Standing with BRDRS", value: LOOK[b.standing].label }]} /></section>
        <section><h2 className="k-h2 mb-1">Who can get in</h2><div className="j-links">{people.map((p) => <RowLink key={p.id} icon={<Avatar name={p.name} />} title={p.you ? `${p.name} (you)` : p.name} note={p.invited ? "Invited, hasn't joined yet" : p.email} end={<span className="k-soft">{ROLES.find((r) => r.id === p.roles[b.id])?.name}</span>} />)}<RowLink to="/businesses/team" icon={<Users aria-hidden className="mx-2 size-6 text-(--ink)" />} title="Change who can get in" /></div></section>
      </div>
      <section className="max-w-3xl"><h2 className="k-h2 mb-1">Moving on</h2><div className="j-links">
        {!b.moving && <RowLink to={`/businesses/transfer?id=${b.id}`} icon={<ArrowRightLeft aria-hidden className="size-6 text-(--ink)" />} title="Transfer to a new owner" note="Bookings, reviews and photos go with it." />}
        <RowLink to={`/businesses/remove?id=${b.id}`} icon={<Trash2 aria-hidden className="size-6 text-(--bad)" />} title="Remove from BRDRS" note="Close it for good. Your other businesses stay." />
      </div></section>
    </Page>
  );
}

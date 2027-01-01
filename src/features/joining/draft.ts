"use client";
import { LIVE } from "@/lib/live";
import { countryOf, PAPERS, typeOf, type DocId, type TypeId } from "./data";
import { persisted } from "./persist";

export type DocState = "uploading" | "ok" | "blurry" | "type" | "big" | "wrong" | "failed" | "refused";
export interface Doc { state: DocState; name: string; /** What BRDRS, or the upload, said was wrong with it. */ why?: string; /** Where it was stored, for a file sent with a form. */ key?: string }
export type PartnerState = "none" | "id" | "bank" | "done" | "more";
export interface Draft {
  type: TypeId | ""; country: string;
  name: string; line: string; address: string; city: string; /** Other towns they work in, as typed. */ also: string; link: string;
  person: string; role: "" | "owner" | "director" | "manager"; phone: string; email: string;
  method: "bank" | "mobile"; bank: string; holder: string; /** Only the last four digits are ever kept. */ last4: string;
  partner: PartnerState;
  docs: Partial<Record<DocId, Doc>>;
  signed: string; agreed: boolean;
  /** Set once the first real question is answered, so the welcome page knows there is something to come back to. */
  begun: boolean;
}
export const EMPTY: Draft = { type: "", country: "", name: "", line: "", address: "", city: "", also: "", link: "", person: "", role: "", phone: "", email: "", method: "bank", bank: "", holder: "", last4: "", partner: "none", docs: {}, signed: "", agreed: false, begun: false };
/** A half-finished application, for `/join?show=resume` and the preview addresses. */
export const SAMPLE: Draft = { ...EMPTY, begun: true, type: "restaurant", country: "NG", name: "Yaba Long Table", line: "Long tables, loud music and party jollof", address: "14 Sample Street, Yaba", city: "Lagos", person: "Tomi Bello", role: "owner", phone: "801 555 0142", email: "tomi@example.com", bank: "Sample Bank", holder: "Yaba Long Table Ltd", last4: "4821" };

/* The demo's own copy. Connected, the answers are BRDRS's: see application.ts. */
const store = persisted<Draft>("brdrs-join-1", EMPTY, (d) => ({ ...d, docs: Object.fromEntries(Object.entries(d.docs).filter(([, doc]) => doc?.state === "ok")) }));
export const useDraft = store.use;
export const readDraft = store.get;
export const setDraft = (change: Partial<Draft>) => store.set({ ...store.get(), ...change });
export const clearDraft = () => store.set(EMPTY);

/* ---------- Steps ---------- */
export type StepId = "business" | "you" | "payouts" | "documents" | "agreement" | "review";
export const STEP_NAME: Record<StepId, string> = { business: "Your business", you: "You", payouts: "Getting paid", documents: "Documents", agreement: "The agreement", review: "Check and send" };
/** Nothing connects the payment partner yet, so for real that step waits until they're approved. */
export const stepsFor = (country: string): StepId[] => (countryOf(country).route === "partner" ? (LIVE ? ["business", "you", "agreement", "review"] : ["business", "you", "payouts", "agreement", "review"]) : ["business", "you", "payouts", "documents", "agreement", "review"]);
export const papersFor = (d: Pick<Draft, "type" | "role">): DocId[] => ["id", "registration", ...typeOf(d.type).papers, ...(d.role === "manager" ? (["letter"] as const) : [])];

/** They type it the way they'd say it at home. BRDRS keeps it with its country code, so a text or a call gets there. */
export const fullPhone = (phone: string, country: string) => {
  const p = phone.trim(), c = countryOf(country);
  return !p || p.startsWith("+") ? p : `${c.dial} ${c.code === "IT" ? p : p.replace(/^0/, "")}`;
};
export type Problems = Partial<Record<keyof Draft, string>>;
/** What still needs an answer before this step is finished. */
export function problems(step: StepId, d: Draft): Problems {
  const p: Problems = {};
  if (step === "business") {
    if (d.name.trim().length < 2) p.name = "Give the name guests know you by.";
    if (d.line.trim().length < 10) p.line = "Write one short sentence about what you do.";
    if (!d.address.trim()) p.address = "Add the street and area.";
    if (!d.city.trim()) p.city = "Add the town or city.";
    if (d.link.trim() && !/^\S+\.\S{2,}$/.test(d.link.trim())) p.link = "That doesn't look like a web address. Try something like example.com, or leave it out.";
  }
  if (step === "you") {
    if (!/\S+\s+\S+/.test(d.person.trim())) p.person = "Write your first and last name, as they appear on your ID.";
    if (!d.role) p.role = "Choose your role.";
    if (d.phone.replace(/\D/g, "").length < 6) p.phone = "Add a mobile number we can reach you on.";
    if (!/^\S+@\S+\.\S+$/.test(d.email.trim())) p.email = "That doesn't look like an email address. Check it and try again.";
  }
  if (step === "payouts") {
    if (countryOf(d.country).route === "partner") { if (d.partner !== "done") p.partner = "Finish the payment partner's form to carry on."; }
    else {
      if (d.bank.trim().length < 2) p.bank = d.method === "bank" ? "Add the name of your bank." : "Add the name of your mobile money provider.";
      if (d.holder.trim().length < 3) p.holder = "Add the name on the account.";
      if (d.last4.length !== 4) p.last4 = d.method === "bank" ? "Add the full account number." : "Add the full mobile money number.";
    }
  }
  if (step === "documents") {
    const left = papersFor(d).filter((id) => d.docs[id]?.state !== "ok");
    if (left.length) p.docs = left.length === 1 ? `${PAPERS[left[0]].name} is still missing.` : `${left.length} documents are still missing.`;
  }
  if (step === "agreement") {
    if (!d.agreed) p.agreed = "Tick the box to agree.";
    if (d.signed.trim().toLowerCase() !== d.person.trim().toLowerCase() || !d.signed.trim()) p.signed = `Type your name exactly as you gave it: ${d.person || "first and last name"}.`;
  }
  return p;
}
export const finished = (step: StepId, d: Draft) => !Object.keys(problems(step, d)).length;
/** Where to pick up again: the first step with something missing. */
export const nextStep = (d: Draft): StepId => stepsFor(d.country).find((s) => s === "review" || !finished(s, d)) ?? "review";

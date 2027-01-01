"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DocId, TypeId } from "@/features/joining/data";
import type { Pagination } from "./bookings";
import { api, hasCode, type RequestOptions } from "./client";
import type { NewFile } from "./files";

// Shapes from BRDRS-BACKEND vendorApplication and vendorClaims.

/** Which application or claim, and the key from its private link. Without a key it's the signed-in owner's own. */
export type Pass = { id: string; key?: string };
const as = (key?: string): Pick<RequestOptions, "auth" | "linkKey"> => (key ? { auth: false, linkKey: key } : {});

// Applications ------------------------------------------------------------------------------------

export type Answers = Partial<{
  type: TypeId;
  country: string;
  name: string;
  line: string;
  address: string;
  city: string;
  also: string;
  link: string;
  person: string;
  role: "owner" | "director" | "manager";
  phone: string;
  email: string;
  signed: string;
  agreed: boolean;
}>;

export type ApplicationStanding =
  | "draft" | "under-review" | "resent" | "action-needed" | "approved" | "not-approved"
  | "appeal-sent" | "appeal-approved" | "appeal-declined" | "withdrawn";

/** One thing BRDRS asked for: a paper again, an answer in words, or a correction. */
export type Change = { id: string; title: string; note: string; paper?: DocId; question?: string; answer?: string; done: boolean };

export type Application = {
  id: string;
  reference: string;
  standing: ApplicationStanding;
  answers: Answers;
  payout: { method: "bank" | "mobile"; bank: string; holder: string; last4: string; label: string } | { sameAs: string; label: string } | null;
  papers: { id: string; kind: DocId | "appeal"; name: string; status: "SENT" | "ACCEPTED" | "REFUSED"; note: string | null; sentAt: string }[]; // newest first
  needs: DocId[];
  problems: { step: "business" | "you" | "payouts" | "documents" | "agreement"; field: string; message: string }[];
  changes: Change[];
  reason: string | null; // why it was turned down
  appeal: { text: string; sentAt: string; answer: string | null; decidedAt: string | null } | null;
  submittedAt: string | null;
  decidedAt: string | null;
};

export type PayoutInput = { method: "bank" | "mobile"; bank: string; holder: string; number: string } | { sameAs: string };

export const useApplication = (pass: Pass | null) =>
  useQuery({ queryKey: ["application", pass?.id], queryFn: () => api.get<Application>(`/vendor/applications/${pass!.id}`, as(pass!.key)), enabled: Boolean(pass) });

/** Every change answers with the whole application, which goes straight on the screen. */
export function useJoining() {
  const queries = useQueryClient();
  const keep = (a: Application) => {
    queries.setQueryData(["application", a.id], a);
    void queries.invalidateQueries({ queryKey: ["businesses"] });
    return a;
  };
  const at = (pass: Pass) => `/vendor/applications/${pass.id}`;
  return {
    /** `mine`: it belongs to the owner who is signed in, so their sign-in opens it and there's no link. */
    start: async (answers: Answers, mine = false): Promise<Pass> => {
      const { key, application } = await api.post<{ key: string; application: Application }>("/vendor/applications", answers, { auth: mine });
      keep(application);
      return mine ? { id: application.id } : { id: application.id, key };
    },
    /** A corrected email ends the old link and answers with the key of the new one. */
    save: async (pass: Pass, answers: Answers) => {
      const saved = await api.patch<Application & { key?: string; link?: string }>(at(pass), answers, as(pass.key)), { key } = saved;
      delete saved.key;
      delete saved.link;
      keep(saved);
      return key;
    },
    pay: (pass: Pass, payout: PayoutInput) => api.put<Application>(`${at(pass)}/payout`, payout, as(pass.key)).then(keep),
    addPaper: (pass: Pass, kind: DocId, file: NewFile) => api.post<Application>(`${at(pass)}/papers`, { kind, ...file }, as(pass.key)).then(keep),
    removePaper: (pass: Pass, paper: string) => api.delete<Application>(`${at(pass)}/papers/${paper}`, as(pass.key)).then(keep),
    answer: (pass: Pass, change: string, answer: string) => api.post<Application>(`${at(pass)}/changes/${change}`, { answer }, as(pass.key)).then(keep),
    submit: (pass: Pass) => api.post<Application>(`${at(pass)}/submit`, undefined, as(pass.key)).then(keep),
    appeal: (pass: Pass, text: string, file?: NewFile) => api.post<Application>(`${at(pass)}/appeal`, { text, file: file && { name: file.name, objectKey: file.objectKey } }, as(pass.key)).then(keep),
    withdraw: (pass: Pass) => api.post<Application>(`${at(pass)}/withdraw`, undefined, as(pass.key)).then(keep),
  };
}

/** The answer is the same whether or not we know the address. */
export const findLink = (email: string) => api.post("/vendor/applications/find-link", { email }, { auth: false });
export const tellMeWhenOpen = (country: string, email: string) => api.post("/vendor/interest", { country, email }, { auth: false });

// Claims ------------------------------------------------------------------------------------------

export type ClaimWay = "phone" | "email" | "paper";
export type Place = {
  id: string;
  name: string;
  type: TypeId;
  area: string;
  country: string;
  street: string;
  img: string | null;
  phone: string | null; // masked, as its owner would recognise it
  site: string | null;
  taken: boolean;
  ways: ClaimWay[];
  emailAsks: string | null; // the site their address has to be at, when we don't have one of theirs
};
export type ClaimView = {
  id: string;
  reference: string;
  standing: "started" | "waiting" | "approved" | "declined";
  place: Place | null;
  proved: boolean;
  disputed: boolean; // somebody else already looks after it
  answer: string | null;
};
export type ClaimInput = { placeId: string; name: string; email: string; role: string; said?: string };

export const usePlaces = (q: string, limit = 12) =>
  useQuery({
    queryKey: ["places", q, limit],
    queryFn: () => api.get<{ places: Place[]; pagination: Pagination }>("/vendor/claims/places", { query: { q, limit }, auth: false }),
    enabled: q.length > 1,
    placeholderData: keepPreviousData,
  });
export const usePlace = (id: string | null) =>
  useQuery({ queryKey: ["place", id], queryFn: () => api.get<Place>(`/vendor/claims/places/${id}`, { auth: false }), enabled: Boolean(id) });
export const useClaim = (pass: Pass | null) =>
  useQuery({ queryKey: ["claim", pass?.id], queryFn: () => api.get<ClaimView>(`/vendor/claims/${pass!.id}`, as(pass!.key)), enabled: Boolean(pass) });

export function useClaiming() {
  const queries = useQueryClient();
  const keep = (c: ClaimView) => { queries.setQueryData(["claim", c.id], c); return c; };
  return {
    start: async (input: ClaimInput): Promise<Pass> => {
      const { key, claim } = await api.post<{ key: string; claim: ClaimView }>("/vendor/claims", input, { auth: false }).catch((error) => {
        if (hasCode(error, "TAKEN")) void queries.invalidateQueries({ queryKey: ["place", input.placeId] });
        throw error;
      });
      keep(claim);
      return { id: claim.id, key };
    },
    sendCode: (pass: Pass, way: "phone" | "email", email?: string) => api.post<{ sentTo: string; minutes: number; codesLeft: number }>(`/vendor/claims/${pass.id}/code`, { way, email }, as(pass.key)),
    checkCode: (pass: Pass, code: string) => api.post<ClaimView>(`/vendor/claims/${pass.id}/code/check`, { code }, as(pass.key)).then(keep),
    sendPaper: (pass: Pass, file: NewFile) => api.post<ClaimView>(`/vendor/claims/${pass.id}/paper`, { name: file.name, objectKey: file.objectKey }, as(pass.key)).then(keep),
  };
}

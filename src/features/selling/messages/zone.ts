/** Moments from BRDRS as days where the business is, and back. */
export const dayOf = (iso: string | null, timeZone: string) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone }) : "");
/** Midnight at the start of a day. */
export function startOf(day: string, timeZone: string) {
  const at = new Date(`${day}T00:00:00Z`), there = Date.parse(`${at.toLocaleString("sv-SE", { timeZone }).replace(" ", "T")}Z`);
  return new Date(2 * at.getTime() - there).toISOString();
}

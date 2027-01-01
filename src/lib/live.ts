/** Everything comes from BRDRS unless this is the demo, so a portal nobody has set up can't show made-up businesses. */
export const LIVE = process.env.NEXT_PUBLIC_DEMO !== "1";

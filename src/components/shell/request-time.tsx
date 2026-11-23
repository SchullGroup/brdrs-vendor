import { io } from "next/cache";

// The mock store's dates are relative to today, so render them per request.
export async function RequestTime({ children }: { children: React.ReactNode }) {
  await io();
  return children;
}

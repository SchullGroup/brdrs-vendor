"use client";
import { useRouter } from "next/navigation";

/** The kit's navigation, for Next. */
export function useKitGo() {
  const router = useRouter();
  return (to: string) => router.push(to);
}

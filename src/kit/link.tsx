"use client";
import type { ReactNode } from "react";
import Link from "next/link";

/** The kit's link, for Next. */
export const KitLink = ({ to, className, current, children }: { to: string; className?: string; current?: boolean; children: ReactNode }) => <Link href={to} className={className} aria-current={current ? "page" : undefined}>{children}</Link>;

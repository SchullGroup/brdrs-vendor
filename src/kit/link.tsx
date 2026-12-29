"use client";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import Link from "next/link";

type Props = { to: string; current?: boolean; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">;

/** The kit's link, for Next. */
export const KitLink = ({ to, current, children, ...rest }: Props) => <Link href={to} aria-current={current ? "page" : undefined} {...rest}>{children}</Link>;

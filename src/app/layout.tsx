import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const title = "BRDRS Vendor Portal";
const description =
  "Manage your BRDRS bookings, listings, availability and payouts in one place. For hotels, restaurants, events and experiences selling on BRDRS.";

// The link previews (WhatsApp, Slack, X, LinkedIn…) use openGraph and twitter. Their image is
// opengraph-image.png / twitter-image.png in this folder, made absolute with metadataBase.
export const metadata: Metadata = {
  metadataBase: new URL("https://brdrs-vendor.vercel.app"),
  title,
  description,
  applicationName: "BRDRS Vendor",
  openGraph: { type: "website", siteName: "BRDRS", locale: "en_NG", title, description },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#1C82EF" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Providers } from "@/components/providers";
import "./globals.css";

const jakarta = localFont({
  src: "../kit/fonts/PlusJakartaSans.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
});
const inter = localFont({
  src: "../kit/fonts/Inter.woff2",
  variable: "--font-inter",
  weight: "400 800",
});

// Set the theme before the first paint: dark unless the person chose light.
const themeScript = `try{document.documentElement.dataset.theme=localStorage.getItem("brdrs-theme")==="light"?"light":"dark"}catch{}`;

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

export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" className={`${inter.variable} ${jakarta.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full font-sans">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

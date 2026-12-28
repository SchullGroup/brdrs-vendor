import type { NextConfig } from "next";
import links from "./demo/links.json";

// Only this branch publishes as a demo on made-up data, and never as the live site: see demo/README.md.
const isDemo = process.env.BRDRS_DEMO === "1" || (process.env.VERCEL_ENV !== "production" && process.env.VERCEL_GIT_COMMIT_REF === "design/brdrs-2027");
const demoHome = "https://demo.brdrs.invalid";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_DEMO: isDemo ? "1" : "0",
    ...(isDemo && { NEXT_PUBLIC_API_BASE_URL: `${demoHome}/vendor`, NEXT_PUBLIC_UPLOAD_BASE_URL: `${demoHome}/upload`, NEXT_PUBLIC_ORGANIZER_LOGIN_URL: links.organiser, NEXT_PUBLIC_VENDOR_SIGNUP: "/join" }),
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    instantInsights: {
      // Only segments that export `instant` are validated. The portal renders client-side behind
      // AuthGate (the session is in browser storage), so the server only ever renders its
      // "Loading…" and every page under it would be reported as a dropped segment.
      validationLevel: "manual-warning",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

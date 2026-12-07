# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev      # dev server (Turbopack) at http://localhost:3000
npm run build    # production build — also the strictest type/route check available
npm run start    # serve the production build
npm run lint     # ESLint 9 flat config (eslint-config-next core-web-vitals + typescript)
npx tsc --noEmit # typecheck only
```

No test runner is set up yet.

A husky pre-commit hook runs lint-staged (`eslint --fix` on staged JS/TS files; config in `package.json`). Lint errors block the commit; don't bypass with `--no-verify`. Hooks are installed by the `prepare` script on `npm install`.

## Stack

- **Next.js 16.4.6** (App Router, `src/app/`), React 19.3, TypeScript, Tailwind CSS v4. Path alias `@/*` → `src/*`.
- Next 16 differs from older versions. As `AGENTS.md` says, read the relevant guide in `node_modules/next/dist/docs/` before using a Next API you have not checked in this version.
- `next.config.ts` turns on `cacheComponents` and `partialPrefetching`. This affects how data fetching, caching and dynamic rendering must be written, so read the cache components docs before adding data loading.
- Tailwind v4 is CSS-first: theme tokens go in `src/app/globals.css` with `@theme`. There is no `tailwind.config.js`. It runs through the `@tailwindcss/turbopack` loader in `next.config.ts`, not PostCSS.

## Product: BRDRS Vendor Admin Portal

This is the vendor-facing dashboard for BRDRS, a booking marketplace. In the designs the vendor is a restaurant ("Sahara Kitchen") with several branches. **`UI-Screens/` (24 PNGs, numbered 01–24) is the design source of truth**. Open the matching screen before building or changing a page.

### App shell (shared by every screen)
- Left sidebar: BRDRS wordmark, **business + branch switcher** (e.g. "Sahara Kitchen / Lagos Main"), the main nav below, then "Contact support" and a "Vendor Admin Portal" footer.
- Top bar: current section name, today's date, notifications bell, user avatar and menu.
- Each section has its own row of **sub-tabs** under the top bar.

### Responsive (the designs are desktop-only)
Every page must work down to phone width (~360px).
- Below `lg`, the sidebar is hidden and opens as a slide-out drawer from a menu button in the top bar (`MobileNav`).
- Below `md`, data tables stack each row as a card and hide the header row. See `src/components/overview/needs-decision.tsx` for the pattern.
- Multi-column layouts collapse to one column. Pick breakpoints where the content actually fits, not by habit.

### Navigation → screens
| Sidebar | Sub-tabs / screens |
|---|---|
| Overview | 01 |
| Listing | Profile (02), Photos & amenities (03), Products & pricing (04, add/edit offering 05), Locations (06), Verification (07), Preview (08) |
| Bookings | Bookings (10, details 11, reschedule 12, group booking 14), Availability (13), Policies & messages (15) |
| Payments | Transactions (16), Payouts (17), Payout settings (18), Refunds & disputes (19), Reports (20) |
| Insights | Insights (21), Reviews (22) |
| Settings | Staff & permissions (09), Notifications (23), Support & agreement (24) |

### Domain rules taken from the designs
- **Branch scoping:** most data (bookings, hours, address, notifications) belongs to the branch picked in the sidebar switcher. Business profile hours and address apply to the current branch, and other branches are managed under Locations.
- **ID formats:** bookings `SK-####`, transactions `TX-####`, payout batches `PO-####`.
- **Booking statuses:** Requested, Group request, Confirmed, No-show. A vendor accepts, reschedules or declines a request, and the guest is told by email and in-app.
- **Payment lifecycle:** Authorized while a booking is a request, with no fee or net amount yet. It becomes Captured when the vendor accepts. A captured payment can later be Disputed. Payouts go out in batches to the vendor's bank.
- **Money:** amounts are shown as `NGN 48,000` (currency code first). The 10% "BRDRS fee" in the designs is marked as illustrative, **not** a real commission policy, so never hardcode it.
- **Time:** default time zone is Africa/Lagos (WAT, UTC+1). Dates are written like `Wed, 7 Oct 2026` and times in 24-hour format.
- There are two kinds of notifications: vendor alerts (Settings → Notifications: in-app, email or SMS for each event) and guest messages (Bookings → Policies & messages). Keep them separate.

### Backend (being integrated screen by screen)

- Endpoints: `docs/api-endpoints.md`. Swagger documents requests but not responses, so take response shapes from the backend source (`BRDRS-BACKEND`, branch `dev`, `src/modules/vendor/*Service.ts`) and type them in `src/lib/api/<area>.ts`. Don't invent endpoints or fields.
- `src/lib/api/client.ts` unwraps the `{ success, message, data }` envelope, refreshes on 401 and throws `ApiError`; show failures with `errorMessage()`. Server state goes through TanStack Query (`src/components/providers.tsx`), not the zustand store.
- Auth is client-side: tokens in `localStorage` ("Keep me signed in") or `sessionStorage` (`src/lib/api/session.ts`). `AuthGate` wraps the portal, sends users to `/login` or `/change-password`, and provides `/vendor/me` through `useMe()` / `useCurrentBranch()`.
- Env: `NEXT_PUBLIC_API_BASE_URL` (up to `/api/v1`), `NEXT_PUBLIC_UPLOAD_BASE_URL` and `NEXT_PUBLIC_ORGANIZER_LOGIN_URL` (where "Group Trip Admin" on `/choose-account` sends people) and `NEXT_PUBLIC_VENDOR_SIGNUP` ("Apply to sell on BRDRS" on `/login` and "Become a partner" on `/choose-account`) in `.env`.
- Screens not yet integrated still read the mock store (`src/store/vendor-store.ts`). Progress is tracked in `.scratch/api-integration/map.md`.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/` (one feature per screen group). See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Coding Rules
1. Think Before Coding

Don't assume. Don't hide confusion. Surface tradeoffs.

Before implementing:

State your assumptions explicitly. If uncertain, ask.

If multiple interpretations exist, present them - don't pick silently.

If a simpler approach exists, say so. Push back when warranted.

If something is unclear, stop. Name what's confusing. Ask.

2. Simplicity First

Minimum code that solves the problem. Nothing speculative.

No features beyond what was asked.

No abstractions for single-use code.

No "flexibility" or "configurability" that wasn't requested.

No error handling for impossible scenarios.

If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

3. Surgical Changes

Touch only what you must. Clean up only your own mess.

When editing existing code:

Don't "improve" adjacent code, comments, or formatting.

Don't refactor things that aren't broken.

Match existing style, even if you'd do it differently.

If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:

Remove imports/variables/functions that YOUR changes made unused.

Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

4. Goal-Driven Execution

Define success criteria. Loop until verified.

Transform tasks into verifiable goals:

"Add validation" → "Write tests for invalid inputs, then make them pass"

"Fix the bug" → "Write a test that reproduces it, then make it pass"

"Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]

# BarberSync implementation plan

## Scope
A mock-data-only, mobile-first Next.js App Router front end for BarberSync, a Talisay City barbershop discovery and reservation platform. No backend, payments, messaging, maps, GPS, marketing tools, or barber accounts.

## Routes
- `/` Home: public discovery hero, recommendations preview, browse CTA, offline/error state demo.
- `/browse` Browse verified shops with search, barangay, service/clientele tags and rating sort.
- `/shops/[shopId]` Public shop profile, address/landmark/photos, services, barbers, reviews and customer-only review/booking actions.
- `/login`, `/signup`, `/profile` Account flows and customer preferences.
- `/bookings` Customer My Bookings, cancellation requests and final cancellation statuses.
- `/owner` Owner dashboard with verification banner and schedule snapshot.
- `/owner/shop` Shop registration and profile management.
- `/owner/calendar` Day/week reservation schedule, per-barber view and cancellation requests.
- `/owner/history` Customer service history search.
- `/owner/walkins` Walk-in entry, queue and no-show actions.
- `/owner/reports` Daily/monthly report tables and simple visual bars.
- `/admin` Verification queue and account management.
- `/admin/tags` Admin-managed service/clientele tag list.

## Component structure
`AppShell` and `Sidebar` provide the responsive role-aware navigation. Shared primitives include `StatusBanner`, `SectionHeader`, `ShopCard`, `Tag`, `MetricCard`, `EmptyState`, `LoadingState`, `ErrorState`, `Toast`, and accessible form controls. Feature components include `BookingWizard`, `SlotPicker`, `ReviewForm`, `VerificationQueue`, `ReservationTable`, `CalendarBoard`, `ReportPanel`, and `RoleSwitcher`.

## DFD-to-code map
- `process1_account`: `services/process1_account.ts` for login, sign-up, profile and admin account management; screens `/login`, `/signup`, `/profile`, `/admin`.
- `process2_shop`: `services/process2_shop.ts` for shop registration/profile, verification and tags; screens `/owner/shop`, `/admin`, `/admin/tags`.
- `process3_report`: `services/process3_report.ts` reads D3 and produces daily/monthly summaries; screen `/owner/reports`.
- `process4_reservation`: `services/process4_reservation.ts` exposes 4.1 availability, 4.2 confirmation, 4.3 schedule/history, 4.4 cancellation, 4.5 walk-in/no-show; screens `/shops/[shopId]`, `/bookings`, `/owner/calendar`, `/owner/history`, `/owner/walkins`.
- `process5_discovery`: `services/process5_discovery.ts` reads verified D2, D1 preferences and D4 reviews for browse, profile and rule-based recommendations; screens `/`, `/browse`, `/shops/[shopId]`.
- `process6_review`: `services/process6_review.ts` writes D4 and publishes immediately; screen `/shops/[shopId]`.

## Data stores
`data/accounts.ts`, `data/shops.ts`, `data/reservations.ts`, and `data/reviews.ts` are typed mock stores. `types/entities.ts` contains exactly the 12 modeled entities and no extra persisted entities. Relationship checks live in the service layer. Slots are fixed at 60 minutes; cancelled reservations release their slot. Walk-in Guest is the seeded placeholder customer for the required reservation customer FK gap, and reservation_id is the cancellation reference for the token gap.

## Design system
- **Design movement:** quiet editorial SaaS with a neighborhood-service warmth.
- **Core principles:** calm hierarchy, practical density, visible state, and human-scale touch targets.
- **Color philosophy:** warm ivory/white surfaces make the booking flow feel trustworthy; charcoal text supports AA contrast; terracotta is reserved for actions and the verified pin so the accent feels owned rather than decorative.
- **Layout paradigm:** a left rail on desktop and thumb-friendly bottom bar on mobile, with content arranged as stacked editorial sections rather than dense dashboard grids.
- **Signature elements:** terracotta verification pin, thin rule dividers, and the BarberSync scissors wordmark.
- **Interaction philosophy:** one clear next action per card, immediate feedback for slot conflicts, and role switching visible in the shell.
- **Animation:** short 160–220ms fades/slides only for panels and status changes; no distracting motion in booking-critical controls.
- **Typography:** Inter-style system sans with strong 12–13px labels, 16px body, 28–40px page titles.
- **Brand essence:** a dependable local booking desk for discovering trusted Talisay barbershops; clear, warm, practical.
- **Brand voice:** direct and neighborly. Examples: “Find your next cut in Talisay.” and “Your time is held—see you at the shop.”
- **Wordmark:** text-only BarberSync with a small scissors mark; “Barber” charcoal and “Sync” terracotta.
- **Signature brand color:** terracotta `#C75B3D`.

## Delivery workflow
Install dependencies with `npm install`; run `npm run dev`; validate with `npm run lint`, `npm run typecheck`, and `npm run build`; commit the complete project to `main` and push to `thirdyGod/proman_barbershop`.

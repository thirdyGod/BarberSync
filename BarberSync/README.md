# BarberSync

**BarberSync** is a responsive web platform for discovering verified barbershops and reserving services in Talisay City, Negros Occidental.

> Find, book and manage barbershops in Talisay City.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The role switcher persists in local browser state and shows Guest, Customer, Owner and Admin access. Preconfigured customer login: `juan.delacruz@example.com` with any non-empty password. Reservations are handled on-premise; the platform does not use maps, GPS, email/SMS alerts or external authentication.

## Folder map

| Folder | Responsibility |
| --- | --- |
| `app/` | Next.js App Router entry points and global styles |
| `components/` | Responsive shell, role navigation, screens and reusable UI primitives |
| `types/entities.ts` | Exactly the 12 data entities and constrained status types |
| `data/` | Typed account, shop, reservation and review records |
| `services/` | Service layer that can be replaced by a real API |
| `public/manus-routes.json` | Webdev route manifest |
| `plan.md` | Implementation and design plan |
| `TODO.md` | Concrete delivery outcomes |

## System traceability

| System area and data flow | Screen(s) | Service function |
| --- | --- | --- |
| **1.0 Account Management :** customer registration, login, profile, admin account actions | `/signup`, `/login`, `/profile`, `/admin` | `process1_account.login`, `registerCustomer`, `updateCustomerProfile`, `listAccounts` |
| **2.0 Shop Management and Verification :** owner shop registration, profile, services, tags, photos, hours; admin verification decision | `/owner/shop`, `/admin`, `/admin/tags` | `process2_shop.submitShopRegistration`, `setVerification`, `listTags`, `addShopTag` |
| **3.0 Report Generation :** daily/monthly bookings, peak hours and service counts | `/owner/reports` | `process3_report.getReport` |
| **4.1 Check Slot Availability :** service, barber, date and available fixed slots | `/shops/[shopId]` booking wizard | `process4_reservation.getAvailableSlots` |
| **4.2 Confirm Reservation / D3:** reservation record, booking reference and slot blocking | `/shops/[shopId]` confirmation | `process4_reservation.createReservation` |
| **4.3 Provide Schedule and History / D3:** customer history, owner day/week schedule, customer service history | `/bookings`, `/owner/calendar`, `/owner/history` | `getCustomerBookings`, `getShopSchedule`, `getCustomerHistory` |
| **4.4 Process Cancellation / D3:** customer request, owner decision, released slot | `/bookings`, `/owner/calendar` | `requestCancellation`, `resolveCancellation` |
| **4.5 Record Walk-in and No-show / D3:** owner walk-in entry, shared queue and no-show flag | `/owner/walkins`, `/owner/calendar` | `addWalkIn`, `flagNoShow` |
| **5.0 Discovery and Recommendation :** verified listings, filters, profiles and rule-based reason | `/`, `/browse`, `/shops/[shopId]` | `process5_discovery.searchShops`, `recommendedShops`, `getShopCardData` |
| **6.0 Review and Rating Management :** immediate-publish 1–5 star review with optional comment | `/shops/[shopId]` | `process6_review.addReview`, `getShopReviews` |

## Design summary

BarberSync uses a quiet editorial SaaS aesthetic: warm ivory and white surfaces, charcoal text, subtle rules and one owned terracotta accent (`#C75B3D`). The type hierarchy is a system sans with compact uppercase eyebrows, generous page titles and readable 14–16px body copy. The text wordmark keeps “Barber” charcoal and “Sync” terracotta for a clear, compact brand signature. Reusable components include `AppShell`, responsive role navigation, `ShopCard`, `BookingWizard`, `SlotPicker` behavior, status pills, metrics, review forms, data tables, reports and loading/empty/error/success states.

Navigation is role-based. Guests see Home, Browse and Login. Customers see Home, Browse, My Bookings and Profile. Owners see Overview, Calendar, Shop Profile, Walk-ins and Reports. Admins see Verification, Tag List and Public Listings.

## End-to-end checklist

| Flow | Implemented behavior |
| --- | --- |
| Guest browse/filter | Verified shops only; search, barangay, service tag and rating sorting; public profiles/reviews |
| Customer sign-up | Required name; optional gender; protected account recorded password; role persists locally |
| Recommendations | Rule-based preferred service, clientele tag and rating reason; no AI label |
| Booking | Service → barber → date → fixed 60-minute slot → confirmation with reservation_id |
| Slot conflict | Existing online and walk-in reservations disable the same barber/date/time; cancelled records release it |
| Cancellation | Customer requests; owner approves/declines; status shown; approval sets Cancelled and releases the slot |
| Walk-in/no-show | Owner uses Walk-in Guest placeholder; walk-in blocks the same slot logic; past records can be flagged No-Show |
| Reviews | Guests read; Customers post 1–5 stars and optional comment; review publishes immediately |
| Verification | Owner submits Pending shop; admin approves/rejects; Verified pin makes Talisay shop public |
| Reports | Owner daily/monthly toggle with bookings, completed, recorded value, peak hour, bars and service counts |
| Admin | Pending queue, verification decisions, customer account list and tag management |
| States | Loading, empty results, offline/error banner, success confirmations and focus-visible controls |

## Assumptions and schema-gap workarounds

1. **Walk-in customer FK:** `RESERVATION.customer_id` remains required. Walk-ins use the preconfigured placeholder Customer named “Walk-in Guest” with `walkin@guest.local`, as specified.
2. **Cancellation token gap:** there is no booking token field. The logged-in Customer requests cancellation directly from My Bookings using `reservation_id` as the reference.
3. **Slot duration:** services have no duration field, so every bookable slot is fixed at 60 minutes.
4. **Persistence:** the records are intentionally kept in local stores. The role switcher uses browser local storage only to preserve the current preconfigured perspective.
5. **Owner preconfigured context:** the Owner role is preconfigured for `Jared Barbershop` so the schedule, reports, walk-ins and admin verification flows are immediately visible.
6. **Public listing:** only `verification_status === "Verified"` and `verified_pin === true` shops are returned from discovery.

## Hostinger deployment note

For Hostinger, use a Node.js application deployment with Node 20+ and the project root as the application directory. Install with `npm install`, build with `npm run build`, and start with `npm run start` on the assigned `PORT`. If the hosting plan only supports static files, export the front end through a compatible static adapter first; this prototype intentionally uses the Next.js App Router runtime.

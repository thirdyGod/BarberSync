# BarberSync delivery outcomes

- Responsive mobile-first BarberSync web app uses TypeScript strict, Next.js App Router, React, Tailwind CSS and lucide-react; uses mock data only and runs with `npm install` and `npm run dev`.
- BarberSync branding is used everywhere: text wordmark, browser metadata, login/sign-up, footer, empty states, README and package name; tagline is “Find, book and manage barbershops in Talisay City.”
- Guest can browse only verified Talisay City shops by search, barangay, service tags, clientele tags and rating sort; guests can read profiles/reviews but cannot reserve, cancel, review or receive recommendations.
- Customer can sign up with required name and optional gender, log in, edit preferred services, receive rule-based recommendations with a reason, reserve a service/barber/date/slot, see booking history, request cancellation and post a 1–5 star review with optional comment.
- Booking uses fixed 60-minute slots within shop hours, disables outside-hours/booked slots, blocks conflicting online and walk-in reservations for the same barber/date/time, and shows reservation_id as the booking reference.
- Owner can register/manage shop details, address, barangay, landmark, description, photos, hours, barbers, services/prices and tags; owner sees verification status, schedule, customer history, cancellation requests, walk-ins/no-shows and daily/monthly reports.
- Admin can review pending shops, approve only Talisay City shops with verified_pin set, reject shops, manage accounts and manage service/clientele tags; only verified shops appear publicly.
- Reviews publish immediately and guests can read them; barbers have no accounts; optional gender is used only for recommendations and never blocks booking.
- UI includes loading, empty, error/offline and success states for screens and accessible touch/focus states.
- README includes overview, run instructions, folder map, DFD-to-code map, design summary, navigation map, end-to-end checklist, assumptions and schema-gap workarounds.

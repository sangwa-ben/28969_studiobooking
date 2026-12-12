# Proposed website and portal plan

**Status:** This is a future design. The current app has public booking pages
and an admin panel, but it does not provide client or photographer accounts.

See the [proposed booking process](portal_booking.png) and its
[editable diagram source](portal_booking.drawio).

## Navigation

- **Public website:** Home, Services, Studio, Contact
- **Client portal:** Booking, Payments, My Sessions, Profile
- **Photographer portal:** Studio Rental, Calendar, Payments, Profile
- **Admin panel:** Benx Artistic staff manage the whole system

In the proposed design, clients and photographers register and sign in to their
own portals. Admins use a private sign-in. Account recovery uses a one-time
reset link that expires, and passwords are stored as secure hashes.

## User journeys

### Client photoshoot

1. Register or sign in (in the proposed portal; currently guests submit their contact details directly on the booking form).
2. Select a photoshoot package and enter the requested date and time.
3. StudioBook checks the shared calendar immediately. If the time is occupied
   or blocked, it rejects the request and asks the client to choose another
   time. No admin review is needed for an unavailable time.
4. If the time is free, the client sends the 50% deposit and uploads the payment
   screenshot. StudioBook reserves the slot as `PENDING_APPROVAL`.
5. An admin checks the screenshot and approves the booking, which records the
   50% deposit and sets the booking to `CONFIRMED`.
6. The client pays the remaining 50% balance at the studio, where staff record
   the payment and mark the session `COMPLETED`.

### Photographer studio rental

The photographer chooses a package, date, and start time, reviews the RWF
rental price, and submits the 50% deposit screenshot. The same availability
check, `PENDING_APPROVAL` reservation, admin deposit approval, and
remaining-balance-at-the-studio process apply.

### Admin

The admin can view clients, photographers, bookings, the shared calendar, and
payments. They can cancel bookings, block unavailable dates, manage packages
and rental prices, and record payments received at the studio.

Rescheduling must pass the same availability check. A conflict is rejected
automatically rather than sent to an admin for conflict resolution.

## Booking and payment rules

- There is one studio and one shared calendar for both booking types.
- An occupied time is rejected before a booking is created.
- A free time is reserved as pending approval after the customer submits a 50%
  deposit screenshot.
- Admin approval records the deposit and confirms the booking. Rejection or
  cancellation releases the reserved time.
- The remaining balance is paid at the studio and recorded in the admin panel.

## Central database proposal

The calendar should be derived from active bookings and admin-created studio
blocks, rather than maintaining a second source of booking dates.

| Entity | Purpose |
|---|---|
| `USER_ACCOUNT` | Login email, password hash, role, and account status |
| `CLIENT_PROFILE` | Client details linked to a client account |
| `PHOTOGRAPHER_PROFILE` | Photographer details linked to a photographer account |
| `SERVICE_PACKAGE` | Photoshoot package, duration, and price |
| `BOOKING` | Booking type, account, time range, price snapshot, deposit proof, and status |
| `STUDIO_BLOCK` | Admin-defined unavailable date/time ranges |
| `BOOKING_PAYMENT` | Amount, payment method, and timestamp |
| `ADMIN_AUDIT_EVENT` | Admin approvals, declines, reschedules, cancellations, and refunds |

Bookings remain `PENDING_APPROVAL` while an admin checks the 50% deposit
screenshot. Approval records the deposit and changes the booking to
`CONFIRMED`; the remaining balance is paid at the studio. Cancellation releases
the reserved time.

## Cancellation and remaining design decisions

- **Implemented cancellation rule:** Cancelling a `PENDING_APPROVAL` booking
  releases the reserved time immediately. Cancelling a `CONFIRMED` booking
  allows the admin to either keep the recorded 50% deposit or refund/remove
  recorded payments before releasing the time. `COMPLETED` bookings cannot be
  cancelled.
- **Unbuilt future portal scope:** `USER_ACCOUNT`, `CLIENT_PROFILE`,
  `PHOTOGRAPHER_PROFILE`, `STUDIO_BLOCK`, rescheduling, `ADMIN_AUDIT_EVENT`,
  final required profile fields, and role-based admin permissions remain
  design-only proposals for a future milestone.

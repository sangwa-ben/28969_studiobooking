# StudioBook data dictionary overview

This page summarizes what each table stores and how the booking records fit
together.

| Table | What it stores |
|---|---|
| `CLIENT` | People booking a photoshoot |
| `PHOTOGRAPHER` | Photographers who rent the studio |
| `SERVICE_PACKAGE` | Photoshoot and rental packages in RWF |
| `BOOKING` | Photoshoot or studio rental, date, time, deposit screenshot, and status |
| `BOOKING_PAYMENT` | Payments made for a booking |

## Booking rules

`BOOKING.BOOKING_TYPE` is either `PHOTO_SESSION` or `STUDIO_RENTAL`:

- A photoshoot needs a client and package.
- A rental needs a photographer renter. New rental bookings also save the
  selected package; older rental rows can have no package.

There is one studio, so every booking uses the same availability schedule.
`START_AT` and `END_AT` define the time reserved. The selected package sets
the duration and price. `PACKAGE_PRICE` stores the RWF price snapshot for
either booking type, `CUSTOMER_NOTES` stores optional session details, and
`PAYMENT_PROOF` stores the uploaded deposit screenshot with its MIME type.

New bookings stay `PENDING_APPROVAL` and reserve their time while an admin
checks the 50% deposit screenshot. Approval records the deposit in
`BOOKING_PAYMENT` and confirms the booking. The remaining balance is paid at
the studio and recorded by staff.

This overview is not yet the full Phase IV data dictionary. Add one row for
every column, including its Oracle type and size, nullability, constraints, and
the reason for each design choice.

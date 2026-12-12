# How the StudioBook tables are organized

The current design keeps client, photographer, package, booking, and payment
details in separate tables. The notes below explain the main idea behind that
separation.

## 1NF

Each column stores one value. Each payment has its own row.

## 2NF

Each table has a primary key, and the other columns describe that record.

## 3NF

Each kind of information has one table: `CLIENT`, `PHOTOGRAPHER`, and
`SERVICE_PACKAGE`. `BOOKING` connects them. A photoshoot booking has a client
and selected package; a studio rental has a photographer renter and selected
package (older legacy rental rows can have no package). The project has one
studio, so availability is checked across all bookings. Neither booking type
selects a studio photographer. Payment records are in `BOOKING_PAYMENT`, and
the balance is calculated from them.

These notes describe the current model at a high level. To meet Phase II, add
the raw dataset, real example rows at each normal form, the dependencies removed
at each step, and a map from every raw field to its target column.

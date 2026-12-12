# How a booking moves through StudioBook

```mermaid
flowchart TD
    A[Choose booking type] --> B[Client wants a photoshoot]
    A --> C[Photographer wants to rent the studio]
    B --> D[Choose package, date and time]
    C --> D
    D --> F[Check studio schedule]
    F -->|Available| G[Upload 50% deposit screenshot]
    F -->|Busy| H[Choose another time]
    H --> F
    G --> I[Reserve time as pending approval]
    I --> J[Admin checks screenshot]
    J -->|Approved| K[Record deposit and confirm booking]
    J -->|Rejected| L[Cancel booking and release time]
    K --> M[Pay remaining balance at studio]
    M --> N[Update balance and income report]
```

## What happens

There are only two kinds of booking:

- A client books a photoshoot. They choose a package, date, and time. The
  studio provides its photographer.
- A photographer rents the studio. They choose a package, date, and time.

The packages are Basic (one hour, 20,000 RWF), Standard (two hours,
35,000 RWF), and Premium (four hours, 60,000 RWF). Both booking types use the
same studio calendar.

StudioBook checks the shared schedule before accepting a time. If the slot is
free, the customer submits proof of the 50% mobile-money deposit. The booking
holds the time as pending while an admin reviews the proof. Approval confirms
the booking and records the deposit. The customer pays the balance at the
studio. If the slot is already taken, the customer chooses another time.

There is no room or photographer selection for a client photoshoot. Staff can
view monthly income and payment history after signing in to the admin panel.

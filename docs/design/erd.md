# Current StudioBook database model

```mermaid
erDiagram
    CLIENT o|--o{ BOOKING : "books photoshoot"
    PHOTOGRAPHER o|--o{ BOOKING : "rents studio"
    SERVICE_PACKAGE o|--o{ BOOKING : "selected package"
    BOOKING ||--o{ BOOKING_PAYMENT : "paid with"

    CLIENT {
        number client_id PK
        varchar2 first_name
        varchar2 last_name
        varchar2 email
    }

    PHOTOGRAPHER {
        number photographer_id PK
        varchar2 first_name
        varchar2 last_name
        varchar2 email
    }

    SERVICE_PACKAGE {
        number package_id PK
        varchar2 package_name
        number duration_minutes
        number price
    }

    BOOKING {
        number booking_id PK
        varchar2 booking_type
        number client_id FK
        number photographer_id FK
        number package_id FK
        number package_price
        timestamp start_at
        timestamp end_at
        varchar2 customer_notes
        blob payment_proof
        varchar2 payment_proof_mime_type
        varchar2 status
    }

    BOOKING_PAYMENT {
        number payment_id PK
        number booking_id FK
        number amount
        varchar2 payment_method
    }

```

The project represents one studio, so the model does not need a studio or room
table. A photoshoot booking stores its client and selected package. A rental
booking stores the photographer and selected package. Both types use the same
schedule. A new booking holds its time while an admin checks the 50% deposit
proof. Approval records the deposit and confirms the booking.

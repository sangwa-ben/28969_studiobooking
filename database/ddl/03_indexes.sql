-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE INDEX ix_booking_client_start
    ON booking (client_id, start_at);

CREATE INDEX ix_booking_renter_start
    ON booking (photographer_id, start_at);

CREATE INDEX ix_booking_status_start
    ON booking (status, start_at);

CREATE INDEX ix_booking_package
    ON booking (package_id);

CREATE INDEX ix_payment_booking_paid
    ON booking_payment (booking_id, paid_at);

CREATE INDEX ix_payment_paid_at
    ON booking_payment (paid_at);

CREATE UNIQUE INDEX uq_client_email_ci
    ON client (LOWER(email));

CREATE UNIQUE INDEX uq_photographer_email_ci
    ON photographer (LOWER(email));

CREATE UNIQUE INDEX uq_service_package_name_ci
    ON service_package (LOWER(package_name));

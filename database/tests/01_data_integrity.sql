-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
SET SERVEROUTPUT ON

DECLARE
    invalid_booking_count NUMBER;
    orphan_booking_count  NUMBER;
    invalid_balance_count NUMBER;
    orphan_payment_count  NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO invalid_booking_count
      FROM booking
     WHERE end_at <= start_at
        OR booking_type NOT IN ('PHOTO_SESSION', 'STUDIO_RENTAL')
        OR status NOT IN (
            'PENDING_APPROVAL', 'CONFIRMED', 'COMPLETED', 'CANCELLED'
        );

    SELECT COUNT(*)
      INTO orphan_booking_count
      FROM booking b
      LEFT JOIN client c ON c.client_id = b.client_id
      LEFT JOIN photographer p ON p.photographer_id = b.photographer_id
      LEFT JOIN service_package sp ON sp.package_id = b.package_id
     WHERE (b.booking_type = 'PHOTO_SESSION' AND
            (b.client_id IS NULL OR c.client_id IS NULL OR
             b.photographer_id IS NOT NULL OR b.package_id IS NULL))
        OR (b.booking_type = 'STUDIO_RENTAL' AND
            (b.client_id IS NOT NULL OR b.photographer_id IS NULL))
        OR (b.photographer_id IS NOT NULL AND p.photographer_id IS NULL)
        OR (b.package_id IS NOT NULL AND sp.package_id IS NULL);

    SELECT COUNT(*)
      INTO invalid_balance_count
      FROM v_booking_balance
     WHERE total_paid > total_due OR balance_due < 0;

    SELECT COUNT(*)
      INTO orphan_payment_count
      FROM booking_payment p
      LEFT JOIN booking b ON b.booking_id = p.booking_id
     WHERE b.booking_id IS NULL OR p.amount <= 0;

    IF invalid_booking_count > 0 OR orphan_booking_count > 0
       OR invalid_balance_count > 0 OR orphan_payment_count > 0 THEN
        RAISE_APPLICATION_ERROR(
            -20001,
            'StudioBook integrity check failed. Invalid bookings=' ||
            invalid_booking_count || ', orphan bookings=' || orphan_booking_count ||
            ', invalid balances=' || invalid_balance_count ||
            ', orphan payments=' || orphan_payment_count
        );
    END IF;

    DBMS_OUTPUT.PUT_LINE('StudioBook booking and payment integrity checks passed.');
END;
/

SELECT table_name, num_rows
  FROM user_tables
 WHERE table_name IN (
     'CLIENT', 'PHOTOGRAPHER', 'SERVICE_PACKAGE',
     'BOOKING', 'BOOKING_PAYMENT'
 )
 ORDER BY table_name;

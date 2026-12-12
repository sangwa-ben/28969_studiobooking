-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE booking ADD customer_notes VARCHAR2(500)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN
            RAISE;
        END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE booking DROP CONSTRAINT ck_booking_customer';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -2443 THEN
            RAISE;
        END IF;
END;
/

ALTER TABLE booking
    ADD CONSTRAINT ck_booking_customer CHECK (
        (booking_type = 'PHOTO_SESSION' AND client_id IS NOT NULL
            AND photographer_id IS NULL AND package_id IS NOT NULL)
        OR
        (booking_type = 'STUDIO_RENTAL' AND client_id IS NULL
            AND photographer_id IS NOT NULL)
    );

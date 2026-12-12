-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE booking ADD payment_proof BLOB';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN
            RAISE;
        END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE booking ADD payment_proof_mime_type VARCHAR2(32)';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -1430 THEN
            RAISE;
        END IF;
END;
/

BEGIN
    EXECUTE IMMEDIATE 'ALTER TABLE booking DROP CONSTRAINT ck_booking_status';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -2443 THEN
            RAISE;
        END IF;
END;
/

UPDATE booking
   SET status = 'PENDING_APPROVAL'
 WHERE status = 'PENDING';

ALTER TABLE booking MODIFY status DEFAULT 'PENDING_APPROVAL';

ALTER TABLE booking
    ADD CONSTRAINT ck_booking_status
    CHECK (status IN (
        'PENDING_APPROVAL', 'CONFIRMED', 'COMPLETED', 'CANCELLED'
    ));

BEGIN
    EXECUTE IMMEDIATE q'[
        ALTER TABLE booking ADD CONSTRAINT ck_booking_proof_mime
        CHECK (payment_proof_mime_type IS NULL OR payment_proof_mime_type IN
            ('image/jpeg', 'image/png', 'image/webp'))
    ]';
EXCEPTION
    WHEN OTHERS THEN
        IF SQLCODE != -2264 THEN
            RAISE;
        END IF;
END;
/

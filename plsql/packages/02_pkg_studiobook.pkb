-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE OR REPLACE PACKAGE BODY pkg_studiobook AS
    PROCEDURE create_booking(
        p_booking_type       IN  VARCHAR2,
        p_package_id         IN  NUMBER,
        p_start_at           IN  VARCHAR2,
        p_first_name         IN  VARCHAR2,
        p_last_name          IN  VARCHAR2,
        p_email              IN  VARCHAR2,
        p_phone              IN  VARCHAR2,
        p_customer_notes     IN  VARCHAR2,
        p_payment_proof      IN  BLOB,
        p_proof_mime_type    IN  VARCHAR2,
        p_booking_id         OUT NUMBER,
        p_package_price      OUT NUMBER,
        p_deposit_amount     OUT NUMBER
    ) IS
        l_booking_type VARCHAR2(20) := UPPER(TRIM(p_booking_type));
        l_start_at TIMESTAMP;
        l_end_at TIMESTAMP;
        l_price NUMBER(10, 2);
        l_duration NUMBER(5);
        l_conflicts NUMBER;
        l_client_id NUMBER;
        l_photographer_id NUMBER;
    BEGIN
        IF l_booking_type IS NULL OR l_booking_type NOT IN ('PHOTO_SESSION', 'STUDIO_RENTAL') THEN
            RAISE_APPLICATION_ERROR(-20001, 'Choose a valid booking type.');
        END IF;
        IF p_package_id IS NULL OR p_package_id <= 0 THEN
            RAISE_APPLICATION_ERROR(-20001, 'Choose a valid package.');
        END IF;
        IF p_first_name IS NULL OR p_last_name IS NULL
           OR LENGTH(TRIM(p_first_name)) = 0 OR LENGTH(TRIM(p_last_name)) = 0
           OR LENGTH(p_first_name) > 80 OR LENGTH(p_last_name) > 80
           OR p_email IS NULL OR INSTR(p_email, '@') <= 1 OR LENGTH(p_email) > 254
           OR p_phone IS NULL OR LENGTH(p_phone) > 32 THEN
            RAISE_APPLICATION_ERROR(-20001, 'Enter valid customer details.');
        END IF;
        IF p_customer_notes IS NOT NULL AND LENGTH(p_customer_notes) > 500 THEN
            RAISE_APPLICATION_ERROR(-20001, 'Session details are too long.');
        END IF;
        IF p_payment_proof IS NULL OR DBMS_LOB.GETLENGTH(p_payment_proof) = 0 THEN
            RAISE_APPLICATION_ERROR(-20001, 'Upload a payment screenshot.');
        END IF;
        IF p_proof_mime_type IS NULL OR p_proof_mime_type NOT IN ('image/jpeg', 'image/png', 'image/webp') THEN
            RAISE_APPLICATION_ERROR(-20001, 'Upload a JPG, PNG, or WEBP screenshot.');
        END IF;

        IF p_start_at IS NULL THEN
            RAISE_APPLICATION_ERROR(-20001, 'Choose a booking date and time.');
        END IF;
        l_start_at := TO_TIMESTAMP(p_start_at, 'YYYY-MM-DD"T"HH24:MI');
        IF l_start_at <= LOCALTIMESTAMP
           OR TO_CHAR(l_start_at, 'HH24MI') < '0900'
           OR TO_CHAR(l_start_at, 'HH24MI') >= '1800'
           OR MOD(TO_NUMBER(TO_CHAR(l_start_at, 'MI')), 30) <> 0 THEN
            RAISE_APPLICATION_ERROR(-20001, 'Choose a future time between 9 AM and 6 PM.');
        END IF;

        SELECT duration_minutes, price
          INTO l_duration, l_price
          FROM service_package
         WHERE package_id = p_package_id
           AND is_active = 'Y';

        l_end_at := l_start_at + NUMTODSINTERVAL(l_duration, 'MINUTE');
        IF l_end_at > CAST(TRUNC(l_start_at) AS TIMESTAMP) + NUMTODSINTERVAL(18, 'HOUR') THEN
            RAISE_APPLICATION_ERROR(-20001, 'The package must end by 6 PM.');
        END IF;

        LOCK TABLE booking IN EXCLUSIVE MODE;
        SELECT COUNT(*)
          INTO l_conflicts
          FROM booking b
         WHERE b.status <> 'CANCELLED'
           AND b.start_at < l_end_at
           AND b.end_at > l_start_at;
        IF l_conflicts > 0 THEN
            RAISE_APPLICATION_ERROR(-20002, 'That time is unavailable. Choose a different time.');
        END IF;

        IF l_booking_type = 'PHOTO_SESSION' THEN
            BEGIN
                SELECT client_id
                  INTO l_client_id
                  FROM client
                 WHERE LOWER(email) = LOWER(TRIM(p_email));
            EXCEPTION
                WHEN NO_DATA_FOUND THEN
                    INSERT INTO client (first_name, last_name, email, phone)
                    VALUES (TRIM(p_first_name), TRIM(p_last_name), TRIM(p_email), TRIM(p_phone))
                    RETURNING client_id INTO l_client_id;
            END;
        ELSE
            BEGIN
                SELECT photographer_id
                  INTO l_photographer_id
                  FROM photographer
                 WHERE LOWER(email) = LOWER(TRIM(p_email));
            EXCEPTION
                WHEN NO_DATA_FOUND THEN
                    INSERT INTO photographer (first_name, last_name, email, phone)
                    VALUES (TRIM(p_first_name), TRIM(p_last_name), TRIM(p_email), TRIM(p_phone))
                    RETURNING photographer_id INTO l_photographer_id;
            END;
        END IF;

        INSERT INTO booking (
            booking_type, client_id, photographer_id, package_id, package_price,
            start_at, end_at, customer_notes, payment_proof,
            payment_proof_mime_type, status
        ) VALUES (
            l_booking_type, l_client_id, l_photographer_id, p_package_id, l_price,
            l_start_at, l_end_at, NULLIF(TRIM(p_customer_notes), ''), p_payment_proof,
            p_proof_mime_type, 'PENDING_APPROVAL'
        ) RETURNING booking_id INTO p_booking_id;

        p_package_price := l_price;
        p_deposit_amount := CEIL(l_price / 2);
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20001, 'That package is unavailable.');
        WHEN INVALID_NUMBER OR VALUE_ERROR THEN
            RAISE_APPLICATION_ERROR(-20001, 'Choose a valid booking date and time.');
    END create_booking;

    PROCEDURE approve_deposit(
        p_booking_id          IN  NUMBER,
        p_deposit_amount      OUT NUMBER,
        p_balance_due         OUT NUMBER
    ) IS
        l_price NUMBER(10, 2);
        l_status VARCHAR2(20);
        l_proof BLOB;
        l_paid NUMBER(10, 2);
    BEGIN
        SELECT package_price, status, payment_proof
          INTO l_price, l_status, l_proof
          FROM booking
         WHERE booking_id = p_booking_id
         FOR UPDATE;

        IF l_status <> 'PENDING_APPROVAL' THEN
            RAISE_APPLICATION_ERROR(-20002, 'This booking is not awaiting approval.');
        END IF;
        IF l_proof IS NULL OR DBMS_LOB.GETLENGTH(l_proof) = 0 THEN
            RAISE_APPLICATION_ERROR(-20002, 'This booking has no payment screenshot.');
        END IF;

        p_deposit_amount := CEIL(l_price / 2);
        SELECT COALESCE(SUM(amount), 0)
          INTO l_paid
          FROM booking_payment
         WHERE booking_id = p_booking_id;
        IF p_deposit_amount > l_price - l_paid THEN
            RAISE_APPLICATION_ERROR(-20002, 'The deposit exceeds the booking balance.');
        END IF;

        INSERT INTO booking_payment (booking_id, amount, payment_method, notes)
        VALUES (
            p_booking_id, p_deposit_amount, 'MOBILE_MONEY',
            '50% deposit screenshot verified by admin'
        );
        UPDATE booking
           SET status = 'CONFIRMED'
         WHERE booking_id = p_booking_id;
        p_balance_due := l_price - p_deposit_amount;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20003, 'Booking not found.');
    END approve_deposit;

    PROCEDURE record_payment(
        p_booking_id      IN  NUMBER,
        p_amount          IN  NUMBER,
        p_payment_method  IN  VARCHAR2,
        p_notes           IN  VARCHAR2,
        p_payment_id      OUT NUMBER
    ) IS
        l_price NUMBER(10, 2);
        l_status VARCHAR2(20);
        l_paid NUMBER(10, 2);
        l_method VARCHAR2(20) := UPPER(TRIM(p_payment_method));
    BEGIN
        IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 99999999.99 THEN
            RAISE_APPLICATION_ERROR(-20001, 'Enter a valid payment amount.');
        END IF;
        IF l_method NOT IN ('CASH', 'CARD', 'MOBILE_MONEY', 'BANK_TRANSFER', 'OTHER') THEN
            RAISE_APPLICATION_ERROR(-20001, 'Choose a supported payment method.');
        END IF;
        IF p_notes IS NOT NULL AND LENGTH(p_notes) > 500 THEN
            RAISE_APPLICATION_ERROR(-20001, 'Payment notes are too long.');
        END IF;

        SELECT package_price, status
          INTO l_price, l_status
          FROM booking
         WHERE booking_id = p_booking_id
         FOR UPDATE;
        IF l_status = 'CANCELLED' THEN
            RAISE_APPLICATION_ERROR(-20001, 'Payments cannot be added to cancelled bookings.');
        ELSIF l_status = 'PENDING_APPROVAL' THEN
            RAISE_APPLICATION_ERROR(-20002, 'Approve the deposit before recording another payment.');
        END IF;

        SELECT COALESCE(SUM(amount), 0)
          INTO l_paid
          FROM booking_payment
         WHERE booking_id = p_booking_id;
        IF p_amount > l_price - l_paid THEN
            RAISE_APPLICATION_ERROR(-20002, 'Payment exceeds the available booking balance.');
        END IF;

        INSERT INTO booking_payment (booking_id, amount, payment_method, notes)
        VALUES (p_booking_id, p_amount, l_method, NULLIF(TRIM(p_notes), ''))
        RETURNING payment_id INTO p_payment_id;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20003, 'Booking not found.');
    END record_payment;

    PROCEDURE update_booking_status(
        p_booking_id       IN  NUMBER,
        p_action           IN  VARCHAR2,
        p_refund           IN  CHAR,
        p_refunded_amount  OUT NUMBER,
        p_retained_amount  OUT NUMBER
    ) IS
        l_status VARCHAR2(20);
        l_paid NUMBER(10, 2);
        l_action VARCHAR2(20) := UPPER(TRIM(p_action));
    BEGIN
        p_refunded_amount := 0;
        p_retained_amount := 0;
        SELECT status
          INTO l_status
          FROM booking
         WHERE booking_id = p_booking_id
         FOR UPDATE;

        IF l_action = 'COMPLETE' THEN
            IF l_status = 'COMPLETED' THEN
                RAISE_APPLICATION_ERROR(-20002, 'This booking is already completed.');
            ELSIF l_status = 'CANCELLED' THEN
                RAISE_APPLICATION_ERROR(-20002, 'Cancelled bookings cannot be completed.');
            ELSIF l_status <> 'CONFIRMED' THEN
                RAISE_APPLICATION_ERROR(-20002, 'Approve the deposit before completing this booking.');
            END IF;
            UPDATE booking SET status = 'COMPLETED' WHERE booking_id = p_booking_id;
        ELSIF l_action = 'CANCEL' THEN
            IF l_status = 'CANCELLED' THEN
                RAISE_APPLICATION_ERROR(-20002, 'This booking is already cancelled.');
            ELSIF l_status = 'COMPLETED' THEN
                RAISE_APPLICATION_ERROR(-20002, 'Completed bookings cannot be cancelled.');
            END IF;
            SELECT COALESCE(SUM(amount), 0)
              INTO l_paid
              FROM booking_payment
             WHERE booking_id = p_booking_id;
            IF UPPER(NVL(p_refund, 'N')) = 'Y' THEN
                DELETE FROM booking_payment WHERE booking_id = p_booking_id;
                p_refunded_amount := l_paid;
            ELSE
                p_retained_amount := l_paid;
            END IF;
            UPDATE booking SET status = 'CANCELLED' WHERE booking_id = p_booking_id;
        ELSE
            RAISE_APPLICATION_ERROR(-20001, 'Choose a valid booking action.');
        END IF;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20003, 'Booking not found.');
    END update_booking_status;

    PROCEDURE create_catalog_record(
        p_record_type       IN  VARCHAR2,
        p_first_name        IN  VARCHAR2,
        p_last_name         IN  VARCHAR2,
        p_email             IN  VARCHAR2,
        p_phone             IN  VARCHAR2,
        p_package_name     IN  VARCHAR2,
        p_description      IN  VARCHAR2,
        p_duration_minutes IN  NUMBER,
        p_price            IN  NUMBER,
        p_record_id        OUT NUMBER
    ) IS
        l_record_type VARCHAR2(20) := UPPER(TRIM(p_record_type));
    BEGIN
        IF l_record_type = 'CLIENT' THEN
            IF p_first_name IS NULL OR p_last_name IS NULL OR p_email IS NULL
               OR LENGTH(TRIM(p_first_name)) = 0 OR LENGTH(TRIM(p_last_name)) = 0
               OR INSTR(p_email, '@') <= 1 OR LENGTH(p_email) > 254
               OR (p_phone IS NOT NULL AND LENGTH(p_phone) > 32) THEN
                RAISE_APPLICATION_ERROR(-20001, 'Enter valid client details.');
            END IF;
            INSERT INTO client (first_name, last_name, email, phone)
            VALUES (TRIM(p_first_name), TRIM(p_last_name), TRIM(p_email), TRIM(p_phone))
            RETURNING client_id INTO p_record_id;
        ELSIF l_record_type = 'PACKAGE' THEN
            IF p_package_name IS NULL OR LENGTH(TRIM(p_package_name)) = 0
               OR LENGTH(p_package_name) > 100
               OR p_duration_minutes IS NULL OR p_duration_minutes < 1
               OR p_duration_minutes > 99999
               OR p_price IS NULL OR p_price < 0 OR p_price > 99999999.99
               OR (p_description IS NOT NULL AND LENGTH(p_description) > 500) THEN
                RAISE_APPLICATION_ERROR(-20001, 'Enter a valid service package.');
            END IF;
            INSERT INTO service_package (
                package_name, description, duration_minutes, price
            ) VALUES (
                TRIM(p_package_name), NULLIF(TRIM(p_description), ''),
                p_duration_minutes, p_price
            ) RETURNING package_id INTO p_record_id;
        ELSE
            RAISE_APPLICATION_ERROR(-20001, 'Choose a valid catalog record type.');
        END IF;
    EXCEPTION
        WHEN DUP_VAL_ON_INDEX THEN
            RAISE_APPLICATION_ERROR(-20002, 'A record with these details already exists.');
    END create_catalog_record;
END pkg_studiobook;
/

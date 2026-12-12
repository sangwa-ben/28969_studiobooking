-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE OR REPLACE PACKAGE pkg_studiobook AS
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
    );

    PROCEDURE approve_deposit(
        p_booking_id          IN  NUMBER,
        p_deposit_amount      OUT NUMBER,
        p_balance_due         OUT NUMBER
    );

    PROCEDURE record_payment(
        p_booking_id      IN  NUMBER,
        p_amount          IN  NUMBER,
        p_payment_method  IN  VARCHAR2,
        p_notes           IN  VARCHAR2,
        p_payment_id      OUT NUMBER
    );

    PROCEDURE update_booking_status(
        p_booking_id       IN  NUMBER,
        p_action           IN  VARCHAR2,
        p_refund           IN  CHAR,
        p_refunded_amount  OUT NUMBER,
        p_retained_amount  OUT NUMBER
    );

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
    );
END pkg_studiobook;
/

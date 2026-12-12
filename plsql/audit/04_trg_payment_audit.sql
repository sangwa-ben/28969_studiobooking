-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE OR REPLACE TRIGGER trg_booking_payment_audit
AFTER INSERT OR UPDATE OR DELETE ON booking_payment
FOR EACH ROW
BEGIN
    IF INSERTING THEN
        pkg_audit.write_entry(
            'BOOKING_PAYMENT', 'INSERT', :NEW.payment_id, SYSTIMESTAMP, NULL,
            'booking_id=' || :NEW.booking_id || ';amount=' || TO_CHAR(:NEW.amount)
        );
    ELSIF UPDATING THEN
        pkg_audit.write_entry(
            'BOOKING_PAYMENT', 'UPDATE', :NEW.payment_id, SYSTIMESTAMP,
            'booking_id=' || :OLD.booking_id || ';amount=' || TO_CHAR(:OLD.amount),
            'booking_id=' || :NEW.booking_id || ';amount=' || TO_CHAR(:NEW.amount)
        );
    ELSIF DELETING THEN
        pkg_audit.write_entry(
            'BOOKING_PAYMENT', 'DELETE', :OLD.payment_id, SYSTIMESTAMP,
            'booking_id=' || :OLD.booking_id || ';amount=' || TO_CHAR(:OLD.amount),
            NULL
        );
    END IF;
END;
/

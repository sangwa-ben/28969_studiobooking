-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE OR REPLACE TRIGGER trg_booking_audit
AFTER INSERT OR UPDATE OR DELETE ON booking
FOR EACH ROW
BEGIN
    IF INSERTING THEN
        pkg_audit.write_entry(
            'BOOKING', 'INSERT', :NEW.booking_id, SYSTIMESTAMP, NULL,
            'status=' || :NEW.status || ';start=' || TO_CHAR(:NEW.start_at, 'YYYY-MM-DD HH24:MI')
        );
    ELSIF UPDATING THEN
        pkg_audit.write_entry(
            'BOOKING', 'UPDATE', :NEW.booking_id, SYSTIMESTAMP,
            'status=' || :OLD.status || ';start=' || TO_CHAR(:OLD.start_at, 'YYYY-MM-DD HH24:MI'),
            'status=' || :NEW.status || ';start=' || TO_CHAR(:NEW.start_at, 'YYYY-MM-DD HH24:MI')
        );
    ELSIF DELETING THEN
        pkg_audit.write_entry(
            'BOOKING', 'DELETE', :OLD.booking_id, SYSTIMESTAMP,
            'status=' || :OLD.status || ';start=' || TO_CHAR(:OLD.start_at, 'YYYY-MM-DD HH24:MI'),
            NULL
        );
    END IF;
END;
/

-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE OR REPLACE PACKAGE BODY pkg_audit AS
    PROCEDURE write_entry(
        p_table_name  IN VARCHAR2,
        p_operation   IN VARCHAR2,
        p_record_id   IN NUMBER,
        p_changed_at  IN TIMESTAMP,
        p_old_values  IN VARCHAR2,
        p_new_values  IN VARCHAR2
    ) IS
    BEGIN
        IF p_table_name IS NULL OR p_operation IS NULL OR p_record_id IS NULL THEN
            RAISE_APPLICATION_ERROR(-20090, 'Audit entry details are required.');
        END IF;

        INSERT INTO audit_log (
            table_name, operation, record_id, changed_at, changed_by,
            old_values, new_values
        ) VALUES (
            UPPER(p_table_name), UPPER(p_operation), p_record_id, p_changed_at,
            SYS_CONTEXT('USERENV', 'SESSION_USER'), p_old_values, p_new_values
        );
    END write_entry;
END pkg_audit;
/

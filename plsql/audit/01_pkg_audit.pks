-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE OR REPLACE PACKAGE pkg_audit AUTHID DEFINER AS
    PROCEDURE write_entry(
        p_table_name  IN VARCHAR2,
        p_operation   IN VARCHAR2,
        p_record_id   IN NUMBER,
        p_changed_at  IN TIMESTAMP,
        p_old_values  IN VARCHAR2,
        p_new_values  IN VARCHAR2
    );
END pkg_audit;
/

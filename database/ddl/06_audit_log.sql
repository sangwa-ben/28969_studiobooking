-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE TABLE audit_log (
    audit_id    NUMBER GENERATED ALWAYS AS IDENTITY,
    table_name  VARCHAR2(30) NOT NULL,
    operation   VARCHAR2(10) NOT NULL,
    record_id   NUMBER NOT NULL,
    changed_at  TIMESTAMP NOT NULL,
    changed_by  VARCHAR2(128) NOT NULL,
    old_values  VARCHAR2(4000),
    new_values  VARCHAR2(4000),
    CONSTRAINT pk_audit_log PRIMARY KEY (audit_id),
    CONSTRAINT ck_audit_log_operation CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE'))
);

CREATE INDEX ix_audit_log_changed_at
    ON audit_log (changed_at);

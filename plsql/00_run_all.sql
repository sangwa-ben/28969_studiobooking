-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
SET SERVEROUTPUT ON
WHENEVER SQLERROR EXIT SQL.SQLCODE

@@packages/01_pkg_studiobook.pks
@@packages/02_pkg_studiobook.pkb
@@analytics/01_pkg_reports.pks
@@analytics/02_pkg_reports.pkb
@@audit/01_pkg_audit.pks
@@audit/02_pkg_audit.pkb
@@audit/03_trg_booking_audit.sql
@@audit/04_trg_payment_audit.sql
@@audit/05_trg_audit_log_guard.sql

SHOW ERRORS PACKAGE pkg_studiobook
SHOW ERRORS PACKAGE BODY pkg_studiobook
SHOW ERRORS PACKAGE pkg_reports
SHOW ERRORS PACKAGE BODY pkg_reports
SHOW ERRORS PACKAGE pkg_audit
SHOW ERRORS PACKAGE BODY pkg_audit
SHOW ERRORS TRIGGER trg_booking_audit
SHOW ERRORS TRIGGER trg_booking_payment_audit
SHOW ERRORS TRIGGER trg_audit_log_guard

SELECT object_name, object_type, status
  FROM user_objects
 WHERE object_name IN (
     'PKG_STUDIOBOOK', 'PKG_REPORTS', 'PKG_AUDIT', 'TRG_BOOKING_AUDIT',
     'TRG_BOOKING_PAYMENT_AUDIT', 'TRG_AUDIT_LOG_GUARD'
 )
 ORDER BY object_type;

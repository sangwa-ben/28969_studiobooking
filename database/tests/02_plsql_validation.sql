-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
SET SERVEROUTPUT ON

DECLARE
    l_invalid_objects NUMBER;
BEGIN
    SELECT COUNT(*)
      INTO l_invalid_objects
      FROM user_objects
     WHERE object_name IN (
         'PKG_STUDIOBOOK', 'PKG_REPORTS', 'PKG_AUDIT', 'TRG_BOOKING_AUDIT',
         'TRG_BOOKING_PAYMENT_AUDIT', 'TRG_AUDIT_LOG_GUARD'
     )
       AND status <> 'VALID';

    IF l_invalid_objects > 0 THEN
        RAISE_APPLICATION_ERROR(-20990, 'StudioBook PL/SQL objects need compilation fixes.');
    END IF;
    DBMS_OUTPUT.PUT_LINE('StudioBook PL/SQL packages and triggers are valid.');
END;
/

SELECT object_name, object_type, status
  FROM user_objects
 WHERE object_name IN (
     'PKG_STUDIOBOOK', 'PKG_REPORTS', 'PKG_AUDIT', 'TRG_BOOKING_AUDIT',
     'TRG_BOOKING_PAYMENT_AUDIT', 'TRG_AUDIT_LOG_GUARD'
 )
 ORDER BY object_type;

SELECT line, position, text
  FROM user_errors
 WHERE name IN (
     'PKG_STUDIOBOOK', 'PKG_REPORTS', 'PKG_AUDIT', 'TRG_BOOKING_AUDIT',
     'TRG_BOOKING_PAYMENT_AUDIT', 'TRG_AUDIT_LOG_GUARD'
 )
 ORDER BY name, type, sequence;

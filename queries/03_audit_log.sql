-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
SELECT audit_id,
       table_name,
       operation,
       record_id,
       changed_at,
       changed_by,
       old_values,
       new_values
  FROM audit_log
 ORDER BY changed_at DESC, audit_id DESC
 FETCH FIRST 50 ROWS ONLY;

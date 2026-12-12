-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
MERGE INTO client target
USING (
    SELECT 'Avery' AS first_name, 'Morgan' AS last_name,
           'avery.morgan@example.test' AS email, '555-0101' AS phone
      FROM dual
) source
ON (target.email = source.email)
WHEN NOT MATCHED THEN
    INSERT (first_name, last_name, email, phone)
    VALUES (source.first_name, source.last_name, source.email, source.phone);

MERGE INTO client target
USING (
    SELECT 'Samira' AS first_name, 'Khan' AS last_name,
           'samira.khan@example.test' AS email, '555-0102' AS phone
      FROM dual
) source
ON (target.email = source.email)
WHEN NOT MATCHED THEN
    INSERT (first_name, last_name, email, phone)
    VALUES (source.first_name, source.last_name, source.email, source.phone);

MERGE INTO photographer target
USING (
    SELECT 'Jordan' AS first_name, 'Lee' AS last_name,
           'jordan.lee@example.test' AS email, '555-0201' AS phone
      FROM dual
) source
ON (target.email = source.email)
WHEN NOT MATCHED THEN
    INSERT (first_name, last_name, email, phone)
    VALUES (source.first_name, source.last_name, source.email, source.phone);

MERGE INTO photographer target
USING (
    SELECT 'Casey' AS first_name, 'Rivera' AS last_name,
           'casey.rivera@example.test' AS email, '555-0202' AS phone
      FROM dual
) source
ON (target.email = source.email)
WHEN NOT MATCHED THEN
    INSERT (first_name, last_name, email, phone)
    VALUES (source.first_name, source.last_name, source.email, source.phone);

UPDATE service_package
   SET is_active = 'N'
 WHERE package_name IN ('Portrait Essentials', 'Family Portraits');

MERGE INTO service_package target
USING (
    SELECT 'Basic' AS package_name, 'A short session' AS description,
           60 AS duration_minutes, 20000 AS price, 'Y' AS is_active
      FROM dual
) source
ON (target.package_name = source.package_name)
WHEN MATCHED THEN
    UPDATE SET target.description = source.description,
               target.duration_minutes = source.duration_minutes,
               target.price = source.price,
               target.is_active = source.is_active
WHEN NOT MATCHED THEN
    INSERT (package_name, description, duration_minutes, price, is_active)
    VALUES (source.package_name, source.description, source.duration_minutes,
            source.price, source.is_active);

MERGE INTO service_package target
USING (
    SELECT 'Standard' AS package_name, 'More time for your shoot' AS description,
           120 AS duration_minutes, 35000 AS price, 'Y' AS is_active
      FROM dual
) source
ON (target.package_name = source.package_name)
WHEN MATCHED THEN
    UPDATE SET target.description = source.description,
               target.duration_minutes = source.duration_minutes,
               target.price = source.price,
               target.is_active = source.is_active
WHEN NOT MATCHED THEN
    INSERT (package_name, description, duration_minutes, price, is_active)
    VALUES (source.package_name, source.description, source.duration_minutes,
            source.price, source.is_active);

MERGE INTO service_package target
USING (
    SELECT 'Premium' AS package_name, 'Extended session' AS description,
           240 AS duration_minutes, 60000 AS price, 'Y' AS is_active
      FROM dual
) source
ON (target.package_name = source.package_name)
WHEN MATCHED THEN
    UPDATE SET target.description = source.description,
               target.duration_minutes = source.duration_minutes,
               target.price = source.price,
               target.is_active = source.is_active
WHEN NOT MATCHED THEN
    INSERT (package_name, description, duration_minutes, price, is_active)
    VALUES (source.package_name, source.description, source.duration_minutes,
            source.price, source.is_active);

INSERT INTO booking (
    booking_type, client_id, package_id, package_price,
    start_at, end_at, status
)
SELECT 'PHOTO_SESSION',
       c.client_id,
       sp.package_id,
       sp.price,
       CAST(TRUNC(SYSDATE) + 1 + 10 / 24 AS TIMESTAMP),
       CAST(TRUNC(SYSDATE) + 1 + 11 / 24 AS TIMESTAMP),
       'CONFIRMED'
  FROM client c
  JOIN service_package sp ON sp.package_name = 'Basic'
 WHERE c.email = 'avery.morgan@example.test'
   AND NOT EXISTS (
       SELECT 1
         FROM booking b
        WHERE b.start_at = CAST(TRUNC(SYSDATE) + 1 + 10 / 24 AS TIMESTAMP)
          AND b.status <> 'CANCELLED'
   );

INSERT INTO booking (
    booking_type, photographer_id, package_id, package_price,
    start_at, end_at, status
)
SELECT 'STUDIO_RENTAL',
       p.photographer_id,
       sp.package_id,
       sp.price,
       CAST(TRUNC(SYSDATE) + 1 + 14 / 24 AS TIMESTAMP),
       CAST(TRUNC(SYSDATE) + 1 + 16 / 24 AS TIMESTAMP),
       'CONFIRMED'
  FROM photographer p
  JOIN service_package sp ON sp.package_name = 'Standard'
 WHERE p.email = 'casey.rivera@example.test'
   AND NOT EXISTS (
       SELECT 1
         FROM booking b
        WHERE b.photographer_id = p.photographer_id
          AND b.start_at = CAST(TRUNC(SYSDATE) + 1 + 14 / 24 AS TIMESTAMP)
   );

INSERT INTO booking_payment (booking_id, amount, payment_method, notes)
SELECT b.booking_id, 10000, 'CARD', 'Sample booking deposit'
  FROM booking b
  JOIN client c ON c.client_id = b.client_id
 WHERE c.email = 'avery.morgan@example.test'
   AND b.start_at = CAST(TRUNC(SYSDATE) + 1 + 10 / 24 AS TIMESTAMP)
   AND NOT EXISTS (
       SELECT 1
         FROM booking_payment p
        WHERE p.booking_id = b.booking_id
          AND p.notes = 'Sample booking deposit'
   );

COMMIT;

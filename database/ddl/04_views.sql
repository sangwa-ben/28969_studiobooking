-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE OR REPLACE VIEW v_booking_schedule AS
SELECT b.booking_id,
       b.booking_type,
       b.client_id,
       CASE
           WHEN b.client_id IS NOT NULL THEN c.first_name || ' ' || c.last_name
           ELSE p.first_name || ' ' || p.last_name
       END AS customer_name,
       b.photographer_id,
       p.first_name || ' ' || p.last_name AS renter_name,
       b.package_id,
       COALESCE(sp.package_name, 'Studio rental') AS package_name,
       b.package_price,
       b.start_at,
       b.end_at,
       b.status,
       b.created_at
  FROM booking b
  LEFT JOIN client c ON c.client_id = b.client_id
  LEFT JOIN photographer p ON p.photographer_id = b.photographer_id
  LEFT JOIN service_package sp ON sp.package_id = b.package_id;

CREATE OR REPLACE VIEW v_booking_balance AS
SELECT b.booking_id,
       b.booking_type,
       b.client_id,
       CASE
           WHEN b.client_id IS NOT NULL THEN c.first_name || ' ' || c.last_name
           ELSE f.first_name || ' ' || f.last_name
       END AS customer_name,
       COALESCE(sp.package_name, 'Studio rental') AS package_name,
       b.package_price AS total_due,
       COALESCE(SUM(p.amount), 0) AS total_paid,
       b.package_price - COALESCE(SUM(p.amount), 0) AS balance_due,
       b.status
  FROM booking b
  LEFT JOIN client c ON c.client_id = b.client_id
  LEFT JOIN photographer f ON f.photographer_id = b.photographer_id
  LEFT JOIN service_package sp ON sp.package_id = b.package_id
  LEFT JOIN booking_payment p ON p.booking_id = b.booking_id
 WHERE b.status <> 'CANCELLED'
 GROUP BY b.booking_id, b.booking_type, b.client_id, c.first_name, c.last_name,
          f.first_name, f.last_name, sp.package_name, b.package_price, b.status;

CREATE OR REPLACE VIEW v_monthly_income AS
SELECT TRUNC(paid_at, 'MM') AS income_month,
       SUM(amount) AS total_income,
       COUNT(*) AS payment_count
  FROM booking_payment
 GROUP BY TRUNC(paid_at, 'MM');

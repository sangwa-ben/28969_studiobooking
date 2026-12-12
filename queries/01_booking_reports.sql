-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
SELECT booking_id,
       booking_type,
       customer_name,
       package_name,
       package_price,
       start_at,
       end_at,
       status
  FROM v_booking_schedule
 WHERE start_at >= SYSTIMESTAMP
   AND status <> 'CANCELLED'
 ORDER BY start_at;

SELECT booking_type,
       status,
       COUNT(*) AS booking_count
  FROM v_booking_schedule
 GROUP BY booking_type, status
 ORDER BY booking_type, status;

SELECT booking_type,
       COUNT(*) AS booking_count
  FROM v_booking_schedule
 WHERE status = 'CONFIRMED'
   AND start_at >= SYSTIMESTAMP
   AND start_at < SYSTIMESTAMP + INTERVAL '30' DAY
 GROUP BY booking_type
 ORDER BY booking_type;

SELECT TO_CHAR(income_month, 'YYYY-MM') AS income_month,
       total_income,
       payment_count
  FROM v_monthly_income
 ORDER BY income_month DESC;

SELECT booking_id,
       customer_name,
       package_name,
       total_due,
       total_paid,
       balance_due
  FROM v_booking_balance
 WHERE balance_due > 0
 ORDER BY balance_due DESC, booking_id;

SELECT first_booking.booking_id AS booking_one,
       second_booking.booking_id AS booking_two,
       first_booking.start_at AS booking_one_start,
       second_booking.start_at AS booking_two_start
  FROM v_booking_schedule first_booking
  JOIN v_booking_schedule second_booking
    ON second_booking.booking_id > first_booking.booking_id
   AND first_booking.start_at < second_booking.end_at
   AND first_booking.end_at > second_booking.start_at
 WHERE first_booking.status <> 'CANCELLED'
   AND second_booking.status <> 'CANCELLED'
 ORDER BY first_booking.start_at;

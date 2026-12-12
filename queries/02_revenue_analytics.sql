-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
WITH monthly_revenue AS (
    SELECT TRUNC(paid_at, 'MM') AS revenue_month,
           SUM(amount) AS revenue,
           COUNT(*) AS payment_count
      FROM booking_payment
     GROUP BY TRUNC(paid_at, 'MM')
)
SELECT TO_CHAR(revenue_month, 'YYYY-MM') AS revenue_month,
       revenue,
       payment_count,
       SUM(revenue) OVER (ORDER BY revenue_month) AS running_revenue,
       LAG(revenue) OVER (ORDER BY revenue_month) AS previous_month_revenue,
       revenue - LAG(revenue) OVER (ORDER BY revenue_month) AS change_from_previous_month
  FROM monthly_revenue
 ORDER BY revenue_month;

WITH package_revenue AS (
    SELECT sp.package_id,
           sp.package_name,
           SUM(p.amount) AS revenue,
           COUNT(DISTINCT b.booking_id) AS booking_count
      FROM service_package sp
      JOIN booking b ON b.package_id = sp.package_id
      JOIN booking_payment p ON p.booking_id = b.booking_id
     WHERE b.status <> 'CANCELLED'
     GROUP BY sp.package_id, sp.package_name
)
SELECT package_name,
       revenue,
       booking_count,
       DENSE_RANK() OVER (ORDER BY revenue DESC) AS revenue_rank
  FROM package_revenue
 ORDER BY revenue_rank, package_name;

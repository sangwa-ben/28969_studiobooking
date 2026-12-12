-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE OR REPLACE PACKAGE BODY pkg_reports AS
    PROCEDURE open_monthly_income(
        p_month_count IN NUMBER,
        p_income_rows OUT SYS_REFCURSOR
    ) IS
    BEGIN
        IF p_month_count IS NULL OR p_month_count < 1 OR p_month_count > 12 THEN
            RAISE_APPLICATION_ERROR(-20001, 'Choose between 1 and 12 report months.');
        END IF;

        OPEN p_income_rows FOR
            SELECT TO_CHAR(TRUNC(paid_at, 'MM'), 'YYYY-MM') AS income_month,
                   SUM(amount) AS total_income
              FROM booking_payment
             WHERE paid_at >= ADD_MONTHS(TRUNC(SYSDATE, 'MM'), 1 - p_month_count)
               AND paid_at < ADD_MONTHS(TRUNC(SYSDATE, 'MM'), 1)
             GROUP BY TRUNC(paid_at, 'MM')
             ORDER BY TRUNC(paid_at, 'MM') DESC;
    END open_monthly_income;
END pkg_reports;
/

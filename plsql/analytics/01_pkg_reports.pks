-- Student: Sangwabeni | ID: 28969 | Group: C | Project: StudioBook
CREATE OR REPLACE PACKAGE pkg_reports AUTHID DEFINER AS
    PROCEDURE open_monthly_income(
        p_month_count IN NUMBER,
        p_income_rows OUT SYS_REFCURSOR
    );
END pkg_reports;
/

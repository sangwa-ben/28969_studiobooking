# Set up the Oracle database for StudioBook

These steps connect the application to an existing Oracle PDB. They do not
create the project-specific PDB required by Phase III; those setup scripts and
screenshots still need to be added.

## 1. Create an Oracle user

In SQL Developer or SQLcl, create the application user and grant the privileges
needed for local development:

```sql
CREATE USER STUDIOBOOK IDENTIFIED BY "choose-a-local-password";
GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE SEQUENCE, CREATE PROCEDURE TO STUDIOBOOK;
ALTER USER STUDIOBOOK QUOTA UNLIMITED ON USERS;
```

## 2. Configure the app

Copy `.env.example` to `.env`, then set:

```dotenv
DB_USER=STUDIOBOOK
DB_PASSWORD=your-local-password
DB_CONNECT_STRING=localhost:1521/FREEPDB1
```

Set `STUDIOBOOK_ADMIN_PASSWORD` in `.env` for the admin sign-in. Keep `.env`
private and do not commit it.

Customers upload a screenshot of the 50% mobile-money deposit. The booking stays
pending and reserves its time until an admin checks the screenshot and approves
it. The remaining balance is paid at the studio.

## 3. Create the database

Use a new, empty database user for these scripts. They create the schema from
scratch and are not a migration for an older version.

Run these files once, in order:

1. `database/ddl/01_create_tables.sql`
2. `database/ddl/02_constraints.sql`
3. `database/ddl/03_indexes.sql`
4. `database/ddl/04_views.sql`
5. `database/dml/01_sample_data.sql`
6. `database/ddl/06_audit_log.sql`
7. `plsql/00_run_all.sql`

The PL/SQL packages handle booking creation, deposit approval, payment posting,
booking completion, cancellation and the monthly income cursor. Audit triggers
record changes to bookings and payments. The TypeScript server uses bound inputs
when it calls the packages.

For a schema created by the previous version, do not rerun the table creation
scripts. Apply `database/ddl/05_upgrade_existing_bookings.sql` and
`database/ddl/08_add_deposit_approval.sql` and
`database/ddl/06_audit_log.sql`, then rerun
`database/dml/01_sample_data.sql` to add the RWF packages. These migrations do
not convert old USD bookings or payments. Reconcile those records before using
reports that combine old and new financial data.

## 4. Start the app

```sh
cd innovation/apps/studiobook
npm install
cp .env.example .env
npm run build
npm start
```

Set `DB_USER`, `DB_PASSWORD`, `DB_CONNECT_STRING`, and
`STUDIOBOOK_ADMIN_PASSWORD` in `innovation/apps/studiobook/.env`. The app
requires a reachable Oracle database. Open <http://127.0.0.1:8000> after it
starts.

Run `npm test` for the TypeScript domain checks. Run
`database/tests/02_plsql_validation.sql` in SQL Developer or SQLcl after
installing the package.

# StudioBook

**Photography studio booking and rental system** · **Student:** Sangwabeni · **ID:** 28969 · **Group:** C

StudioBook lets customers request a photoshoot or studio rental. Staff review the 50% deposit screenshot, manage bookings and payments, and view income reports. Both booking types use the same studio schedule.

| Package | Duration | Price |
| --- | ---: | ---: |
| Basic | 1 hour | 20,000 RWF |
| Standard | 2 hours | 35,000 RWF |
| Premium | 4 hours | 60,000 RWF |

## Capstone phases

### Phase I — Business process

The two BPMN diagrams show the booking flow at two levels: the studio booking overview and the detailed deposit review and payment process.

#### BPMN 1 — Studio booking overview

![Studio booking options and availability](docs/business_process/bpmn.png)

[Open the editable diagram](docs/business_process/bpmn.drawio) · [Process notes](docs/business_process/booking_lifecycle.md)

#### BPMN 2 — Deposit review and payment

![Deposit review, booking confirmation and studio payment](docs/proposal/portal_booking.png)

[Open the editable diagram](docs/proposal/portal_booking.drawio)

### Phase II — Data and logical design

The design includes a five-entity ERD, normalization notes, and a data dictionary.

- [ERD](docs/design/erd.png)
- [Data dictionary](docs/design/data_dictionary.md)
- [Normalization notes](docs/design/normalization.md)

The required untouched 500+ row raw dataset, dataset card, quality counts, real normalization examples, and raw-field mapping still need to be added.

### Phase III — Oracle PDB setup

[Database setup guide](database/setup/README.md) covers the project database setup. Add the PDB, admin-user, tablespace, archive-log, and verification scripts and screenshots from your own Oracle installation.

### Phase IV — Tables and data

Oracle scripts create the tables, constraints, indexes, views, sample records, and integrity checks under `database/`. The exam's staging, cleaning, bulk-load, delete-rule, and run-evidence items still need to be completed against your PDB.

### Phase V — PL/SQL and analysis

The application uses Oracle packages and SQL reports for booking, payments, audit records, and income analysis.

- [StudioBook package](plsql/packages/01_pkg_studiobook.pks)
- [Reporting package](plsql/analytics/01_pkg_reports.pks)
- [Revenue analytics](queries/02_revenue_analytics.sql)

### Phase VI — Rules, security, and auditing

The repository includes audit packages and triggers, booking validation, and protected admin sign-in.

- [Audit package and triggers](plsql/audit/01_pkg_audit.pks)
- [Database validation script](database/tests/02_plsql_validation.sql)

Run these against your own PDB and include the results and security evidence in your submission.

### Phase VII — Web app and presentation

StudioBook's local web app is written in TypeScript and connects to Oracle through the database package. Client and photographer portals and automated MoMo checkout remain future ideas.

- [Innovation app guide](innovation/README.md)
- [TypeScript server](innovation/apps/studiobook/src/server.ts)
- [Browser app](innovation/apps/studiobook/src/client.ts)
- [Portal proposal](docs/proposal/portal_scope.md)

## Run locally

Requirements: Node.js 22 or newer and an Oracle database with the StudioBook schema and PL/SQL package installed.

```sh
npm install
cp .env.example .env
npm run build
npm start
```

Set `DB_USER`, `DB_PASSWORD`, `DB_CONNECT_STRING`, and `STUDIOBOOK_ADMIN_PASSWORD` in `.env`. Keep `.env` private. The server listens on `0.0.0.0` by default; set `HOST=127.0.0.1` to limit it to your computer.

## Folder guide

- `database/setup/` — Phase III setup guide and scripts
- `database/ddl/`, `database/dml/`, `database/tests/` — Phase IV schema, sample data, and checks
- `docs/business_process/` — Phase I BPMN diagram and notes
- `docs/design/` — Phase II ERD, dictionary, and normalization
- `plsql/` and `queries/` — Phase V and VI database logic and reports
- `innovation/apps/studiobook/src/` — Phase VII TypeScript app
- `innovation/apps/studiobook/static/` — Phase VII web page and styles
- `innovation/README.md` — app setup notes
- `docs/proposal/` — future portal design and the second BPMN view
- `.vscode/` — workspace settings, tasks, and launch setup

# StudioBook

**A photography studio booking and rental app for Benx Artistic.** Customers request a shoot or studio rental; staff review deposits, manage bookings and payments, and check income reports.

`Sangwabeni` · `Student ID 28969` · `Group C` · `TypeScript` · `Oracle SQL and PL/SQL`

## Business process

**1. Studio booking overview**

![Studio booking overview](docs/business_process/bpmn.png)

[Editable diagram](docs/business_process/bpmn.drawio) · [Process notes](docs/business_process/booking_lifecycle.md)

**2. Deposit review and payment**

![Deposit review and payment](docs/proposal/portal_booking.png)

[Editable diagram](docs/proposal/portal_booking.drawio)

## Capstone phases

| Phase | Focus | Files |
| --- | --- | --- |
| I | Business process and BPMN | `docs/business_process/`, `docs/proposal/` |
| II | Data sourcing, normalization, and logical design | `data/`, `docs/design/` |
| III | Oracle PDB setup | `database/setup/`, `screenshots/` |
| IV | Tables, data loading, and checks | `database/ddl/`, `database/dml/`, `database/tests/` |
| V | PL/SQL features and SQL analysis | `plsql/`, `queries/` |
| VI | Rules, security, auditing, and tracing | `plsql/audit/`, `trace/`, `screenshots/` |
| VII | TypeScript web app | `innovation/apps/studiobook/` |

**Still to add:** the anonymized 500+ row source dataset, completed Oracle setup and cleaning work, and evidence from your own database runs.

## Run locally

Use Node.js 22+ and an Oracle database with the StudioBook schema and PL/SQL packages installed.
Copy the example environment file, then enter your Oracle connection and admin password.

```sh
cd innovation/apps/studiobook
npm install
cp .env.example .env
npm run build
npm start
```

Open [http://localhost:8000](http://localhost:8000). Keep `.env` private.

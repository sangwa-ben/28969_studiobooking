# StudioBook

Photography studio booking system built with TypeScript, Oracle SQL, and PL/SQL.

**Student:** Sangwabeni · **Group:** C

## Overview

StudioBook lets customers request a photoshoot or studio rental. Staff review uploaded 50% deposit screenshots, manage bookings and payments, and view income reports. A booking stays pending until staff verify the deposit. The remaining balance is paid at the studio.

## Packages

| Package  | Duration | Price        |
| -------- | -------: | -----------: |
| Basic    | 1 hour   | 20,000 RWF   |
| Standard | 2 hours  | 35,000 RWF   |
| Premium  | 4 hours  | 60,000 RWF   |

Both package types share the same availability schedule. Client and photographer portals and automated MoMo checkout are planned for future work.

## Documentation

- **Business process:** [BPMN diagram](docs/business_process/bpmn.png) ([editable](docs/business_process/bpmn.drawio)) and [process notes](docs/business_process/booking_lifecycle.md)
- **Database design:** [ERD](docs/design/erd.png), [data dictionary](docs/design/data_dictionary.md), and [normalization notes](docs/design/normalization.md)
- **Oracle setup:** [setup guide](database/setup/README.md)
- **Future portals:** [portal scope](docs/proposal/portal_scope.md)

## Project structure

- `src/`: TypeScript server, browser app, and domain checks
- `static/`: HTML and CSS for the web interface
- `database/`: Oracle tables, constraints, indexes, views, sample data, and checks
- `plsql/`: Booking, deposit, payment, status, reporting, and audit packages and triggers
- `queries/`: Booking reports and revenue analytics
- `docs/`: Business process, design, and proposal documents
- `.vscode/`: Workspace settings, tasks, and launch configuration

## Getting started

Requirements: Node.js 22 or newer (see `.nvmrc`) and an Oracle database.

```sh
npm install
cp .env.example .env
npm run build
npm start
```

Set `DB_USER`, `DB_PASSWORD`, `DB_CONNECT_STRING`, and `STUDIOBOOK_ADMIN_PASSWORD` in `.env`. Keep this file private. The app binds to `0.0.0.0` by default. Set `HOST=127.0.0.1` to limit access to your own computer.

## Database setup

1. Create the tables, constraints, indexes, views, and audit log table from `database/ddl/`.
2. In SQL Developer or SQLcl, run `plsql/00_run_all.sql`.
3. Load sample data from `database/dml/`.
4. Check the compiled package with `database/tests/02_plsql_validation.sql`.

## Testing

- TypeScript checks: `npm test`
- Database checks: scripts in `database/tests/`

## Using VS Code

Open the project folder in VS Code and install the suggested Oracle SQL Developer extension for SQL and PL/SQL files. Use **Terminal → Run Task** for builds and checks, and press **F5** to launch the app after creating `.env`.

## References

[Add your sources in APA format, or remove this section.]
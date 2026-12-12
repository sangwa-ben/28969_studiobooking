# Innovation demo app

StudioBook's Phase VII web demo lives in `apps/studiobook/`. It contains the TypeScript server, browser code, and static page.

Run the app from the repository root so it uses the root Node configuration and `.env` file:

```sh
npm install
cp .env.example .env
npm run build
npm start
```

Set the Oracle connection and admin password in the root `.env`. See the [main README](../README.md) for the capstone phases and `database/setup/README.md` for the Oracle setup guide.

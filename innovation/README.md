# Innovation demo app

StudioBook’s Phase VII demo lives in `apps/studiobook/`. The folder holds the TypeScript server, browser code, static page, and the Node setup needed to run it.

From the repository root, start it with:

```sh
cd innovation/apps/studiobook
npm install
cp .env.example .env
npm run build
npm start
```

Set the Oracle connection and admin password in `.env`. Keep that file private. See the [main README](../README.md) for the seven project phases and `../../database/setup/README.md` for the Oracle setup guide.


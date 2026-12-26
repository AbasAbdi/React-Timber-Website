# Timber-Website
A clothing store selling male and female formal attire that i helped create using React, Node, Javascript, and SQLite in my second year.

## Run locally

Use Node.js 24 or newer with npm. From the repository root, run `npm ci` and
`npm start`. Open http://localhost:3000. The API listens on 127.0.0.1:8080.
If port 3000 is busy, set `PORT` for both processes, for example
`PORT=3001 npm start`.

This is a single-user coursework demo. Use fictional data only. The account
and checkout screens simulate sign-in and payments. They do not protect
real credentials or process payments. Keep the app local. To discard all
changes when the API stops, run `TIMBER_DB=:memory: npm start`.

## Verify and maintain

Run `npm test` for API checks with a fresh in-memory database, `npm run build`
to produce the client in `my-react-app/dist`, and `npm audit` for the full
dependency tree. The client is an npm workspace. Use the single root
`package-lock.json` for both the client and the server.

Rsbuild replaces Create React App. The Material UI v4 and swipeable views
components still declare React 16/17 peer dependencies. The root overrides
keep those components on the app's existing React 18 and React DOM versions.
The API now uses SQLite bundled with Node and retains the Timber.db schema.

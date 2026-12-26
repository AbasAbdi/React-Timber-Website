# Timber-Website
A clothing store selling male and female formal attire that i helped create using React, Node, Javascript, and SQLite in my second year.

## Run locally

Use Node.js 24 or newer with npm. From the repository root, run `npm ci` and
`npm start`. Open http://localhost:3000. The API listens on 127.0.0.1:8080.
If port 3000 is busy, set `PORT` for both processes, for example
`PORT=3001 npm start`.

This is a local coursework demo. Use fictional details and a throwaway
passphrase. Registration creates a demo wallet with a simulated balance.
Never enter real payment or identity details. Run
`TIMBER_DB=:memory: npm start` to discard changes when the API stops.

## Demo accounts

Select Login and then Register. Enter an invented email such as
`shopper@example.invalid` and a unique 8–128 character passphrase. Use that
email to sign in. The API verifies a salted scrypt hash and gives the browser
an HttpOnly, SameSite=Strict cookie. Sessions are local to the running
server and expire after 30 minutes. Restarting the API signs everyone out.

The app creates `my-server-app/Timber.local.db`, which Git ignores. The app
does not load or distribute a prebuilt customer database. Plaintext accounts and stored
login flags from the old file are never accepted. Register a new fictional
account. The checkout uses a demo balance and accepts no card credentials.

Staff sign-in is off by default. To try the staff views locally, set
`TIMBER_STAFF_CODE` in your environment to a new throwaway passphrase before
starting the server. Choose Staff and use `DeptWomen`, `DeptMen`, or
`SalesTeam` with that code. This in-memory session setup is intended only
for the local demo. Do not expose the app to the internet.

## Verify and maintain

Run `npm test` for API checks with a fresh in-memory database, `npm run build`
to produce the client in `my-react-app/dist`, and `npm audit` for the full
dependency tree. The client is an npm workspace. Use the single root
`package-lock.json` for both the client and the server.

Rsbuild replaces Create React App. The Material UI v4 and swipeable views
components still declare React 16/17 peer dependencies. The root overrides
keep those components on the app's existing React 18 and React DOM versions.
The API now uses SQLite bundled with Node and retains the Timber.db schema.

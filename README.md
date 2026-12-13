# Node.js E-Commerce Shop (MongoDB)

An Express shop with session login, CSRF protection, an admin product dashboard, a cart, orders, uploaded product images, PDF invoices and password reset by email. The project started on MySQL with Sequelize and was migrated to MongoDB with Mongoose, which is the version in this repo.

## Stack

- Node.js and Express 5
- MongoDB with Mongoose
- EJS views, server-side rendering
- express-session with a MongoDB session store, bcryptjs, csurf, express-validator
- multer for image uploads, nodemailer for email, PDFKit for invoices
- Mocha, Chai and Sinon for tests

## Run it with Docker

```bash
git clone https://github.com/Osamaosy/nodejs-shop-mongodb.git
cd nodejs-shop-mongodb
docker compose up --build
```

In a second terminal, load the demo data:

```bash
docker compose exec app node util/seed.js
```

Then open <http://localhost:3000> and log in with `demo@shop.local` / `demo1234`.

## Deploy a live demo (free, no card)

Render runs the container; MongoDB Atlas provides the database. Render has no MongoDB add-on, and the free Atlas M0 tier is free forever and needs no payment details.

1. **MongoDB Atlas** (free M0): create a cluster, add a database user, allow access from `0.0.0.0/0` (the free Render service has no fixed outbound IP), then copy the `mongodb+srv://...` connection string and add `/shop` as the database name.
2. **Render** (free web service): *New → Blueprint*, pick this repository, and paste the connection string when Render asks for `MONGODB_URI`. `render.yaml` sets the free plan, the Frankfurt region, `/health` as the health check, and generates `SESSION_SECRET`.

The first boot seeds the demo products and the demo customer, so the URL is usable as soon as the deploy goes live. Log in with `demo@shop.local` / `demo1234`; that account is a customer, not an admin.

`render.yaml` also sets `ALLOW_SIGNUP=false`, so the demo database only ever holds seeded data. Admin access on the live demo is optional: add `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the Render dashboard if you want to open `/admin` there. Leave them out and nobody can reach it.

Notes:

- A free Render service sleeps after 15 minutes without traffic. The next visit shows a loading page for about a minute while it wakes.
- Uploaded product images and anything else written to the container's disk are lost on restart. The database keeps everything else.
- `/health` answers `200 {"status":"ok","db":"up"}` when the app and MongoDB are both reachable.
- `SEED_ON_START=false` turns the boot-time seed off.
- A defaced demo is restored with `RESET_DEMO_ON_BOOT=true` plus a restart (see [Reset the demo](#reset-the-demo)).

## Run it locally

Requirements: Node.js 18 or newer, and MongoDB 6 or newer running locally (or a MongoDB Atlas connection string).

1. Clone the repo and install dependencies:

   ```bash
   git clone https://github.com/Osamaosy/nodejs-shop-mongodb.git
   cd nodejs-shop-mongodb
   npm install
   ```

2. Create your environment file and fill it in:

   ```bash
   cp .env.example .env
   ```

   `MONGODB_URI` and `SESSION_SECRET` are the only two you need to start. The mail settings are used by signup and password reset emails; for local development create a free inbox at [Mailtrap](https://mailtrap.io) and copy its SMTP credentials.

3. Create the upload folder (multer writes product images there):

   ```bash
   mkdir -p images
   ```

4. Load demo products and a demo account:

   ```bash
   npm run seed
   ```

5. Start the app:

   ```bash
   npm run dev     # nodemon, restarts on change
   npm start       # plain node
   ```

Open <http://localhost:3000>. Demo login: `demo@shop.local` / `demo1234`. That account is a plain customer: it can fill a cart and place an order, but it cannot open `/admin`. Admin access is described below.

## Admin access

`/admin` is only reachable by an account whose email is in `ADMIN_EMAIL` and whose password is in `ADMIN_PASSWORD`. Those two values are checked at login time, so the admin password is never written to the repository or to the database: the admin user document stores a hash of a random value nobody knows.

```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='something-long' npm start
```

If both are unset, no account can reach `/admin` at all. On a hosted demo, add them in the hosting dashboard (Render: Environment) rather than in a file.

## Reset the demo

One command restores the seeded shop: it deletes the products, every account except the environment admin, and all sessions, then seeds the catalogue and the demo customer again.

```bash
npm run reset-demo                                  # local
node util/seed.js --reset                           # same thing
docker compose exec app npm run reset-demo          # docker compose
```

On Render, set `RESET_DEMO_ON_BOOT=true` and restart the service, then remove the variable. `npm run seed` (the plain script) is the same reset.

## Tests

```bash
npm test
```

The suite covers the auth flow: login with an unknown email, a wrong password and a correct password, signup with hashed password and welcome email, signup with mismatched passwords, logout, password reset for a known and an unknown address, and setting a new password. MongoDB and the mail transport are stubbed with Sinon, so the tests need neither a database nor an SMTP server.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start the server with `node` |
| `npm run dev` | Start with `nodemon` and reload on change |
| `npm run seed` | Wipe products and insert six demo products plus a demo user |
| `node util/seed.js --if-empty` | Seed only when the database is empty (used on deploy) |
| `npm run reset-demo` | Wipe products, users and sessions, then seed the demo data again |
| `npm test` | Run the Mocha test suite |

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | yes | MongoDB connection string, for example `mongodb://localhost:27017/shop` |
| `SESSION_SECRET` | yes | Secret used to sign the session cookie |
| `MAIL_HOST` | for email | SMTP host, for example `sandbox.smtp.mailtrap.io` |
| `MAIL_PORT` | for email | SMTP port, usually `587` |
| `MAIL_USER` | for email | SMTP username |
| `MAIL_PASS` | for email | SMTP password |
| `PORT` | no | HTTP port, defaults to 3000. Render and other platforms set it. |
| `SEED_ON_START` | no | Seed demo data on boot when the database is empty (default `true`) |
| `ADMIN_EMAIL` | for admin | Email that may sign in to `/admin`. Never stored in the database. |
| `ADMIN_PASSWORD` | for admin | Password for that account, checked at login time. Unset means `/admin` is closed. |
| `ALLOW_SIGNUP` | no | `false` closes registration (the hosted demo sets this) |
| `RESET_DEMO_ON_BOOT` | no | `true` wipes and reseeds the demo on the next boot, then set it back to `false` |
| `NODE_ENV` | no | `production` in the container image |

## Project structure

```
app.js                 express app, session, csrf, routes, database connection
controllers/           auth, shop, admin and error handlers
models/                Mongoose schemas for users, products and orders
routes/                route definitions for auth, shop and admin
middleware/            is-auth guard
util/mailer.js         nodemailer transport built from environment variables
util/seed.js           demo data for local development
views/                 EJS templates
public/                CSS and browser scripts
test/                  Mocha, Chai and Sinon tests for the auth flow
```

## Notes

- Uploaded product images are stored on disk under `images/`, so that folder must exist and be writable.
- Invoices are generated with PDFKit and streamed to the client.

## Author

Osama Ibrahim, backend developer (Node.js, TypeScript). [LinkedIn](https://www.linkedin.com/in/osama-rezk)

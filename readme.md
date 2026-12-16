# Showline Ticket Booking

Browse sample events as a guest, then sign in for live availability and ticket booking. [Open the hosted app](https://ticket-booking-pxl6.onrender.com/). Admins can add and edit events, remove listings, and increase capacity.

![Showline’s homepage with a concert hero, category filters, and illustrated event cards](screenshots/events.png)

[Reserve tickets](screenshots/reserve-tickets.png) · [My bookings](screenshots/my-bookings.png) · [Admin dashboard](screenshots/admin.png) · [Mobile layout](screenshots/mobile.png)

## Try the demo

Open **Sign in** and select **Demo guest** to book and cancel sample tickets or **Demo organizer** to manage sample events. Demo changes are stored in the current browser tab.

To test live availability, choose **Sample Customer 1** in one tab and **Sample Customer 2** in another. Book or cancel with either account and watch the available seat count update in both tabs. Each sample account has its own booking history, which is shared with anyone using that same account.

## Run locally

You’ll need Node.js 24.12 or newer and a running PostgreSQL instance. Run the commands from the repository root.

```sh
createdb ticket_booking
createdb ticket_booking_test
cp backend/.env.example backend/.env
node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))'
```

Set `JWT_SECRET` in `backend/.env` to the generated value. Update `DATABASE_URL` and `TEST_DATABASE_URL` with your PostgreSQL username, password, host, and port as needed. The testing database user needs permission to create schemas.

```sh
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run migrate
npm --prefix backend run seed
npm --prefix frontend run build
npm --prefix backend run build
npm --prefix backend start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Express serves the compiled React app and the REST API from the same address. The seed adds sample events and the following accounts to your local database. You can skip it to start with an empty catalogue.

| Role | Email | Password |
| --- | --- | --- |
| Customer | `customer@example.test` | `CustomerDemo123!` |
| Admin | `admin@example.test` | `AdminDemo123!` |

To give an existing account admin access, register it first and then run `npm --prefix backend run make-admin -- email@example.com`.

### Work on the frontend

In separate terminals, run `npm --prefix backend run dev` and `npm --prefix frontend run dev`. Vite proxies API requests to port 3000. If you change the backend `PORT`, set `BACKEND_PORT` to the same value when starting Vite.

## Deploy on Render

Create a Blueprint from this repository’s `main` branch in the [Render dashboard](https://dashboard.render.com/). The Blueprint runs Express and React in one web service and generates the server secrets. When it asks for `DATABASE_URL`, paste the internal connection string of your existing free Render PostgreSQL instance. The service runs in the Singapore region; if your PostgreSQL instance lives in another region, use its external connection string instead, or move the service to the same region.

Customers can create an account on the deployed site. The hosted admin is `admin@example.test`, with an initial password generated in the service’s `RENDER_ADMIN_PASSWORD` environment variable. Use the local demo credentials only with a local database.

The free PostgreSQL instance expires after 30 days. [Render free plan details](https://render.com/docs/free#free-postgres)

## REST API

Send `Authorization: Bearer <token>` with protected requests. Login returns a token and a public user record. All timestamps use ISO 8601, and prices are in INR.

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create a customer with `name`, `email`, and `password` |
| POST | `/api/auth/login` | Public | Sign in with `email` and `password` |
| POST | `/api/auth/sample` | Public | Sign in to sample customer `account` 1 or 2 |
| GET | `/api/auth/me` | Signed in | Get the current user |
| GET | `/api/events` | Signed in | List upcoming events |
| GET | `/api/events/search` | Signed in | Filter upcoming events |
| GET | `/api/events/manage` | Admin | List events for administration, including started events |
| POST | `/api/events` | Admin | Create an event |
| PUT | `/api/events/:id` | Admin | Update supplied event fields |
| DELETE | `/api/events/:id` | Admin | Remove an event from the catalogue |
| POST | `/api/events/:id/add-seats` | Admin | Add seats with `{"seats": 50}` |
| POST | `/api/events/:id/book` | Signed in | Book seats with `{"tickets": 2}` |
| GET | `/api/bookings/me` | Signed in | List the current user’s bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel before the event starts |

Event fields are `code`, `name`, `venue`, `category`, `startsAt`, `price`, and `seatsAvailable`. Supported categories are `concert`, `conference`, `sports`, `theatre`, and `comedy`. Search accepts `q`, `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, and `maxPrice`. Date-only filters cover whole UTC days. Price bounds are inclusive.

Errors use `{"error":{"code":"EVENT_CODE_TAKEN","message":"That event code is already in use."}}`. A 400 means invalid input, 401 means authentication failed, 403 means access is forbidden, 404 means the record is unavailable to the caller, and 409 means a business rule prevented the change.

## Code and data

- `backend/src/` contains Express routes, authentication, event management, and booking logic. PostgreSQL migrations are in `backend/migrations/`.
- `frontend/src/` contains the React and Tailwind pages. Sign-in state stays in the current browser tab. The catalog reuses the Showline artwork. [Image credits](frontend/public/art/credits.md).
- Bookings lock the event row while checking inventory and writing the record. Cancellation takes the same lock and returns seats only when a booking changes from confirmed to cancelled.
- PostgreSQL stores money in minor units. Booking totals are captured at checkout and returned as exact decimal strings.
- Event deletion hides the event while preserving its booking history. Existing bookings from the original schema keep their records, with prices shown as unavailable when the original record had no saved price.

## Tests

```sh
npm --prefix backend test
npm --prefix backend run test:coverage
cd frontend
npx playwright install chromium
npm run test:e2e
```

You can set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use an installed Chromium. The browser tests start an isolated API against the test database and serve a fresh frontend build.

The suite covers concurrent booking and cancellation, exact start-time boundaries, unique event codes, role checks, migrations, and transaction rollback. The browser tests include a two-tab check for live seat updates with the sample accounts.

## AI usage

ChatGPT assisted with development and testing.

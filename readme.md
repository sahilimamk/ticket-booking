# Ticket Booking

`backend/` holds the server code. `frontend/` holds the user interface.

## Backend setup

The backend uses Node.js 24.12 or newer, Express 5, and TypeScript.

```sh
cd backend
npm ci
npm run dev
```

`GET http://localhost:3000/health` returns `{"status":"ok"}`. Set `PORT` to use a different port.

To run the compiled server, use `npm run build` followed by `npm start`.

## Database setup

Run these commands from the repository root to initialize PostgreSQL.

```sh
createdb ticket_booking
psql -v ON_ERROR_STOP=1 -d ticket_booking -f backend/schema.sql
```

The schema creates `"user"`, `event`, and `bookings`. Each user has a `customer` or `admin` role, with `customer` as the default. Each booking links one user to one event.

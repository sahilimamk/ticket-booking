# Ticket Booking

`backend/` holds the server code. `frontend/` holds the user interface.

## Database setup

Run these commands from the repository root to initialize PostgreSQL.

```sh
createdb ticket_booking
psql -v ON_ERROR_STOP=1 -d ticket_booking -f backend/schema.sql
```

The schema creates `"user"`, `event`, and `bookings`. Each user has a `customer` or `admin` role, with `customer` as the default. Each booking links one user to one event.

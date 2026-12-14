# Event Ticket Booking System prompts

## 1. Project setup and database

### Prompt 01 — Basic project structure

Create the basic file structure for my Event Ticket Booking System. Keep it simple and don't create extra folders or files that I haven't asked for.

*Related commit: `8aad48a`*

### Prompt 02 — Initial database tables

Add the PostgreSQL tables for users, events and bookings. Add the primary keys and foreign keys between them. Keep the schema limited to these core entities for now.

*Related commit: `4a6d88f`*

### Prompt 03 — Express and TypeScript backend

Set up the backend using Node.js, Express and TypeScript. Add only the configuration needed to run and build the backend.

*Related commit: `8271e3d`*

### Prompt 04 — Unknown API routes

First add a test for an API endpoint that does not exist. It should return a proper JSON error instead of an HTML response.

*Related commit: `ca7e698`*

### Prompt 05 — JSON API fallback

Implement the missing API route handling so unknown `/api` endpoints return a consistent JSON error response. Don't change the normal frontend routing.

*Related commit: `65ec082`*

### Prompt 06 — Separate app setup and startup

Separate the Express configuration from the server startup. Keep the app setup in its own module so it can be imported by tests without starting the server.

*Related commit: `715e6ec`*

### Prompt 07 — PostgreSQL credentials migration

Prepare the PostgreSQL migration for user credentials. Make sure it works with the existing schema and doesn't destroy existing user or booking data.

*Related commit: `1562ead`*

## 2. Registration and authentication

### Prompt 08 — Customer registration tests

Add tests for customer registration. Cover the basic valid registration flow and the cases where the submitted account details should be rejected.

*Related commit: `96d0074`*

### Prompt 09 — Register customer accounts

Implement customer registration with name, email and password. Validate the input, prevent duplicate email addresses, and don't allow someone to register themselves as an admin.

*Related commit: `38dd0d6`*

### Prompt 10 — Separate password hashing

Move password hashing and password verification into a separate module. Keep authentication routes from containing the hashing implementation directly.

*Related commits: `fcd83c9` for password hashing and `26eb36d` for password verification.*

### Prompt 11 — Login and bearer-token tests

Add tests for login and protected routes. Check that a valid Bearer token is accepted and missing or invalid tokens are rejected.

*Related commit: `ed5f49d`*

### Prompt 12 — Signed-token authentication

Implement login using signed JWTs. Return the token and the public user information, and add an authenticated endpoint to get the currently signed-in user. Keep the signing secret in an environment variable.

*Related commit: `26eb36d`*

### Prompt 13 — Auth router

Move the account and authentication endpoints into their own auth router. Keep the route registration in the main app clean.

*Related commit: `79ba0b6`*

### Prompt 14 — Grant admin access

Add a backend command to grant admin access to an existing registered account using its email. Don't expose admin registration as a public feature.

*Related commit: `6545bb8`*

## 3. Events, search and administration

### Prompt 15 — Event search and administration tests

Add tests for event search and admin-only event operations. Check that normal signed-in users cannot access the admin routes.

*Related commit: `cb12ff5`*

### Prompt 16 — Protected event search and admin routes

Implement protected event listing and search. Support filtering by event name, venue, category, date range and price range. Add separate admin access for managing events, including events that have already started.

*Related commit: `7cacecc`*

### Prompt 17 — Reuse ID validation and fix date boundaries

Avoid repeating event ID validation in different routes. Also check the date-range boundaries carefully so date-only filters include the intended full day.

*Related commit: `c02c88a`*

### Prompt 18 — Admin event-management workflow tests

Add tests for the admin event-management workflow before building the dashboard. Cover creating events, updating them, deleting them and managing the available ticket capacity.

*Related commit: `1e92bf0`*

### Prompt 19 — Admin dashboard for events and seats

Build the admin dashboard features for creating and editing events, removing event listings and increasing the available seat count. Keep these actions restricted to admins.

*Related commit: `4b80de8`*

### Prompt 20 — Separate event data from admin actions

Refactor the event handling so the event fields and the admin-only actions are not mixed together. Keep the event data model clear and the permissions enforced in the backend.

*Related commit: `333548c`*

## 4. Booking and cancellation

### Prompt 21 — Booking inventory and cancellation tests

Add tests for ticket inventory rules. Cover booking only when enough tickets are available, preventing the available count from going below zero, and cancelling a booking only when the event has not started.

*Related commit: `c5a2e35`*

### Prompt 22 — Transactional booking and cancellation

Implement booking and cancellation using PostgreSQL transactions. Lock the event row while checking availability and writing the booking so two users cannot book the same remaining tickets at the same time. When a confirmed booking is cancelled, return its tickets to the available capacity. Roll back the transaction if something fails.

*Related commit: `7027515`*

### Prompt 23 — Share the booking response query

There is repeated logic for fetching booking details. Move it into a shared query so the booking endpoints return the same response shape without duplicating the SQL.

*Related commit: `035af8e`*

## 5. Customer-facing application

### Prompt 24 — Customer booking journey test

Add a browser test for the full customer journey using Chromium. It should cover signing in, browsing events, booking tickets and viewing the booking.

*Related commit: `39548fc`*

### Prompt 25 — Customer sign-in, event browsing and bookings

Build the customer-facing frontend for signing in, viewing upcoming events, booking tickets and checking personal bookings. Add the option to cancel a booking before the event starts. Connect these pages to the existing API instead of duplicating the booking rules in the frontend.

*Related commit: `01e1e6b`*

### Prompt 26 — Shared event timing and stale searches

Reuse the same event timing logic wherever event dates are displayed. Also make sure an older search response cannot overwrite the results of a newer search when the user changes filters quickly.

*Related commit: `58b111e`*

## 6. Schema safety, demo data and responsive layout

### Prompt 27 — Legacy schema and rollback tests

Add tests for upgrading a database created with the older schema. Verify that migrations preserve existing records and that a failed transaction rolls back all of its changes.

*Related commit: `e4b30ff`*

### Prompt 28 — Local demo data and coverage commands

Add a seed command for local sample events and demo accounts so I can test the app without entering everything manually. Also document the commands for running the backend tests and checking coverage.

*Related commit: `4e1995c`*

### Prompt 29 — Mobile event filters

The event filters take too much space on mobile. Make the layout more compact without removing any of the filter options or making them difficult to use.

*Related commit: `46d2f56`*

## 7. Documentation and deployment

### Prompt 30 — README, setup and API documentation

Prepare the README with the installation steps, environment variables, database setup, migration and seed commands, API routes and screenshots. Make sure the instructions match the actual project and don't document features that are not implemented.

*Related commit: `3e0ef30`*

### Prompt 31 — AI usage credit

Add a short AI usage credit to the documentation. Keep it brief and don't turn it into a long explanation.

*Related commits: `287e609`, `a79531d`*

### Prompt 32 — Render deployment

Prepare the project for deployment on Render. Configure the web service and PostgreSQL connection using environment variables, and make sure the deployment starts the built application correctly.

*Related commit: `4a32f7c`*

### Prompt 33 — Reuse the existing Render PostgreSQL database

Update the Render Blueprint so it can use my existing free Render PostgreSQL instance instead of provisioning another database. Preserve the database configuration and use the correct connection string for the deployment region.

*Related commit: `feaf1d0`*

### Prompt 34 — Documentation cleanup

Remove the temporary prompt notes from the documentation. Keep the README focused on setup, usage, API details and the project itself.

*Related commit: `2f7c26a`*

## 8. Guest experience and final frontend refinements

### Prompt 35 — Guest catalog tests

Add browser tests for the guest event catalog. A guest should be able to browse sample events, but should need to sign in before using the live booking features.

*Related commit: `6fd9a4d`*

### Prompt 36 — Apply the Showline visual direction

Update the Ticket Booking frontend with the Showline visual design. Keep the ticket-booking functionality and data flow specific to this project; only bring across the visual direction and the artwork needed for the interface.

*Related commit: `42ec5d1`*

### Prompt 37 — Separate ticket dialog from event browsing

The ticket booking dialog should not be mixed into the event browsing page. Separate it into its own component so the catalog stays easier to maintain.

*Related commit: `4a3b84c`*

### Prompt 38 — Update interface documentation

Update the screenshots and interface documentation so they show the current Ticket Booking design rather than the older version.

*Related commit: `328f2db`*

### Prompt 39 — Guest and organizer demo tests

Add tests for the guest and organizer demo flows. Verify that both demo modes work and that their actions stay within the expected permissions.

*Related commit: `0c5bca8`*

### Prompt 40 — One-click demo access

Add one-click options to enter the app as a demo guest or demo organizer. I should be able to try the main flows without manually creating demo accounts first. Keep demo changes local to the current browser tab.

*Related commit: `c2e2642`*

### Prompt 41 — Tighten browser demo actions

Review the demo actions and make them more predictable. Prevent actions that don't make sense for the current demo state, and keep the demo experience consistent with the real app.

*Related commit: `d16372f`*

## 9. Follow-up prompts by commit

### Prompt 42 — Keep the database schema minimal

Don't add extra tables for now. Keep the user, event and booking relationships clear and use foreign keys properly.

*Grouped with existing commit: `4a6d88f`*

### Prompt 43 — Add timestamps to the main tables

Add a `created_at` timestamp to the user, event and booking tables. It should be set automatically when a record is created.

*Follow-up to `4a6d88f`. The original schema records booking time as `booked_at`. The shared `created_at` fields are a follow-up request.*

### Prompt 44 — Keep the backend configuration straightforward

Don't overcomplicate the backend setup. Add the scripts needed for development and production build, and make sure the TypeScript configuration matches the project.

*Grouped with existing commit: `8271e3d`*

### Prompt 45 — Make API errors consistent

For API errors, return JSON with a useful message and the correct status code. Don't send an HTML error page from an API endpoint.

*Grouped with existing commit: `65ec082`*

### Prompt 46 — Make the app importable in tests

The Express app should be importable without starting the listener. Keep `listen()` in the server entry point only.

*Grouped with existing commit: `715e6ec`*

### Prompt 47 — Preserve existing accounts during the credential migration

Check the migration against an existing database too. It should add the credential fields without dropping users, events or bookings.

*Grouped with existing commit: `1562ead`*

### Prompt 48 — Validate registration input properly

Check for missing name, invalid email and weak or missing password. Return clear validation errors instead of allowing bad data into the database.

*Grouped with existing commit: `38dd0d6`*

### Prompt 49 — Don't return sensitive account fields

After registration, return only the public user details. Never include the password or password hash in the API response.

*Grouped with existing commit: `38dd0d6`*

### Prompt 50 — Keep password handling out of the routes

Use the password utility for both hashing and verification. Routes should call the helper rather than repeat password logic.

*Grouped with existing commits: `fcd83c9`, `26eb36d`*

### Prompt 51 — Handle login failures consistently

Make sure an unknown email and an incorrect password both return a proper authentication error. Don't reveal whether a particular email is registered.

*Grouped with existing commit: `26eb36d`*

### Prompt 52 — Keep authentication middleware reusable

I will need authentication in more than one route, so keep the token verification in reusable middleware instead of writing it separately in every endpoint.

*Grouped with existing commit: `26eb36d`*

### Prompt 53 — Combine event filters

The event search filters should work together. For example, searching by venue and setting a date range should apply both filters, not just the last one selected.

*Grouped with existing commit: `7cacecc`*

### Prompt 54 — Validate event search parameters

Handle invalid dates and invalid price ranges before building the database query. Return a useful client error when the filter values don't make sense.

*Grouped with existing commit: `7cacecc`*

### Prompt 55 — Validate event details in the admin form

Make the required event fields clear and prevent submitting an event with missing details or an invalid ticket capacity.

*Grouped with existing commit: `4b80de8`*

### Prompt 56 — Keep event permissions on the backend

Hiding an admin button in the frontend is not enough. Make sure the API itself rejects event-management requests from users who are not admins.

*Grouped with existing commit: `7cacecc`*

### Prompt 57 — Prevent bookings beyond the available capacity

Check the available tickets using the current database value when the booking is submitted. Don't rely on the number shown earlier on the event page.

*Grouped with existing commit: `7027515`*

### Prompt 58 — Restore tickets only after a successful cancellation

When cancelling a booking, update the booking and the event inventory together. If either database operation fails, roll back both changes.

*Grouped with existing commit: `7027515`*

### Prompt 59 — Keep booking responses consistent

Use the same fields in the booking response wherever the customer views their bookings. Don't make the frontend handle different response shapes for the same booking.

*Grouped with existing commit: `035af8e`*

### Prompt 60 — Show useful states in the customer interface

Add proper loading, empty and error states to the event list and booking section. Don't leave the page blank when there are no events or when the API request fails.

*Grouped with existing commit: `01e1e6b`*

### Prompt 61 — Refresh the customer view after booking

After a booking or cancellation succeeds, update the displayed ticket availability and the customer's booking list so the page doesn't show stale information.

*Grouped with existing commit: `01e1e6b`*

### Prompt 62 — Keep event dates consistent across the app

Use one shared approach for displaying event dates and times. Make sure the event card and booking details don't show different formats or confusing times.

*Grouped with existing commit: `58b111e`*

### Prompt 63 — Make sample data safe to rerun

The local seed command should be safe to run more than once. Avoid creating duplicate demo records every time I use it.

*Grouped with existing commit: `4e1995c`*

### Prompt 64 — Keep mobile filters usable

On a small screen, make the filters fit without pushing the event list too far down. Keep the controls readable and usable on touch screens.

*Grouped with existing commit: `46d2f56`*

### Prompt 65 — Check the deployment instructions against the project

Review the README commands and environment variable names against the actual scripts and configuration. Fix anything that would make a fresh setup fail.

*Grouped with existing commit: `3e0ef30`*

### Prompt 66 — Keep production secrets out of the repository

Make sure the deployment uses environment variables for database credentials and other secrets. Don't put real credentials in the source files or commit them.

*Grouped with existing commit: `4a32f7c`*

### Prompt 67 — Make the visual changes consistent

Apply the same spacing, typography and button treatment across the pages. Don't change the booking behaviour while adjusting the interface.

*Grouped with existing commit: `42ec5d1`*

### Prompt 68 — Keep the booking dialog focused

Keep the ticket quantity and booking action inside the dialog. The event listing should remain easy to scan and shouldn't contain the full booking form.

*Grouped with existing commit: `4a3b84c`*

### Prompt 69 — Make demo access obvious

Keep the guest and organizer demo options easy to find on the entry screen. Make it clear which demo role is being opened before the user continues.

*Grouped with existing commit: `c2e2642`*

### Prompt 70 — Don't let demo mode affect other tabs

Keep the demo session state isolated to the current browser tab. Opening another tab should not silently reuse the same demo session.

*Grouped with existing commit: `c2e2642`*

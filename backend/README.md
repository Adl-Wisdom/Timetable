# UniFlow Time Table Backend

Extracted API for the standalone Time Table app.

This process serves the original UniFlow endpoints needed by schedule, attendance, grades, authentication, and the supporting academic data those screens use.

It uses the existing UniFlow MySQL database. It does not create a second copy of the tables.

## Run

```bash
cd timetable/backend
npm install
copy .env.example .env
npm run dev
```

Default port: `3011`.

Health check: `GET http://localhost:3011/health`

## What was left out

Receptionist, university public data, and the AI chat/monitor admin routes are not part of this API. Schedule generation and group layout endpoints used by the timetable builder are included.

## Original backend

The original API remains in the repo `backend/` folder and was not modified. The original admin app can keep using that process on port `3001`.

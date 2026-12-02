# StudyBloom – AI Study Planner

A full-stack university study planner built with React, Vite, Express, Vercel Functions, and Supabase PostgreSQL.

## Database
The database schema has been created in the Supabase project. The SQL source is in `database/migration.sql`. Do not run it again unless you intentionally reset or migrate the database.

## Environment variables
Set these in **Vercel → Project → Settings → Environment Variables** for Production and Preview:

- `DATABASE_URL`: Supabase PostgreSQL connection string. Prefer the Supabase **Session pooler** connection string for a serverless host. Keep the password private.
- `JWT_SECRET`: a randomly generated secret with at least 32 characters.

For local development only, copy `.env.example` to `.env` and fill in your own values. Never commit `.env` or share its contents.

## Deployment
The GitHub `main` branch is connected to Vercel. Vercel builds the Vite frontend from `npm run build` and serves the API from the `api/` directory.

## API routes
- POST `/api/auth/register` – `{full_name,email,password,available_hours_per_day}`
- POST `/api/auth/login` – `{email,password}`
- POST `/api/auth/logout`
- GET `/api/auth/me`
- GET/POST `/api/subjects`
- GET/POST `/api/plans`
- GET/POST `/api/tasks`
- PATCH/DELETE `/api/tasks/:id`
- GET `/api/health`

Create a subject and a study plan before creating a task.

## Security notes
- Passwords are hashed with Argon2id; plain-text passwords are never stored.
- Authentication uses an HTTP-only, secure production cookie and signed JWT.
- The API derives the student ID from the signed session, not from browser-supplied IDs.
- Database credentials and JWT secrets belong only in server-side environment variables.
- Row Level Security is enabled on all public application tables. The app connects through its trusted server-side PostgreSQL connection.
- The AI-generated schedule feature is not yet connected to an AI provider. Add any future AI provider call on the server only, never in frontend code.

# GHR Intern-Track

Smart Internship Management & Verification System.

## Run the project

1. Open a terminal inside `GHR-Intern-Track`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
   For development:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`.

## Important fixes in this build

- Company Dashboard → My Interns → Manage Intern.
- Company can mark daily attendance with remarks.
- Company can assign tasks with task/due dates.
- Company can review submitted tasks.
- Company can give 1–5 rating and feedback.
- Company can update internship completion status.
- Faculty Dashboard is monitoring-only.
- Faculty View Monitoring loads attendance, company tasks, progress and company feedback.
- Faculty attendance/task/feedback write endpoints are blocked.
- Faculty monitoring checks that the internship is actually assigned to that faculty.
- Database migrations create/upgrade the monitoring-related columns and tables for older databases.

## Notes

The included SQLite database contains the project's existing sample/test data. Keep a backup before replacing an existing local database.

# Time Table extraction report

## Source of truth

The existing UniFlow repository contains:

- `admin/` — Next.js admin dashboard (source of the Time Table UI)
- `backend/` — Express + Prisma + MySQL API
- `demo/` — frontend-only mock of the admin dashboard

The Time Table system in this codebase is the **Schedule** module, plus the Attendance and Grades modules that consume scheduled group/subject pairs.

The new standalone app lives in `timetable/`, with the frontend in `timetable/admin/` and the extracted API in `timetable/backend/`.

## Extraction plan that was followed

1. Inspect the admin frontend, backend routes, Prisma schema, and supporting docs.
2. Map Schedule, Attendance, and Grades dependencies.
3. Copy the admin Next.js app into `timetable/admin/` so UI, styles, and behavior stay the same.
4. Remove modules that are not required by Time Table, Grades, or Attendance.
5. Keep supporting academic pages the builder and matrices actually use.
6. Extract the timetable backend into `timetable/backend` and point the frontend at that process.
7. Do not duplicate tables or invent APIs.
8. Leave `admin/`, `backend/`, and `demo/` unchanged.

## Files and modules migrated

### Application shell
- `app/layout.tsx`, `app/globals.css`, `app/[lang]/layout.tsx`, `app/[lang]/login/page.tsx`
- `app/[lang]/dashboard/layout.tsx`, `middleware.ts`
- Shared providers, theme, language toggle, dashboard shell, sidebar, header
- Auth helpers: `lib/axios.ts`, `lib/api.ts`, `lib/server-api.ts`, `lib/permissions.ts`, `components/auth/ProtectedRoute.tsx`

### Time Table
- `app/[lang]/dashboard/schedule/page.tsx`
- `app/[lang]/dashboard/schedule/manage/page.tsx`
- `app/[lang]/dashboard/schedule/view/page.tsx`
- `components/schedule/**`
- Schedule builder cards, grid, sidebar, AI generator modal, conflict-aware save path

### Attendance
- `app/[lang]/dashboard/attendance/page.tsx`
- `app/[lang]/dashboard/attendance/[id]/page.tsx`
- `app/[lang]/dashboard/attendance/view/page.tsx`
- `app/[lang]/dashboard/attendance/create/page.tsx` (original redirect to the attendance index)
- `components/attendance/**`
- `app/[lang]/dashboard/sheets/attendance/page.tsx`
- `components/sheets/attendance/**`

### Grades
- `app/[lang]/dashboard/grades/page.tsx`
- `app/[lang]/dashboard/grades/[id]/page.tsx`
- `app/[lang]/dashboard/grades/view/page.tsx`
- `components/grades/**`
- `app/[lang]/dashboard/sheets/grades/page.tsx`
- `components/sheets/grades/**`

### Student information used by Time Table
- Student list, create, edit, and view pages
- `components/students/**`
- Group detail student table, which shows student-to-group membership

### Supporting modules retained
- Cohorts, groups, parent groups
- Teachers
- Subjects
- Classrooms / rooms
- Dashboard overview, because login still lands on `/dashboard` and that page already links to Schedule, Attendance, and Grades

## Shared dependencies retained

These were copied from admin because the extracted screens import them:

- All `components/ui/*` used by the original screens
- `components/shared/*`
- Dictionaries `en.json` / `uz.json`
- Tailwind / shadcn configuration
- TanStack Query, axios, dnd-kit, and the original admin package set

`lib/api.ts` still contains some unused original clients (AI, receptionist, university data). They were left in place to avoid rewriting the original API module. The corresponding pages were removed from this app.

## Backend endpoints required

These endpoints now run from `timetable/backend` on port `3011`. Contracts were not changed. The original `backend/` process still serves the original admin app.

- Auth: `/api/auth/login`, `/api/admin/verify`
- Monthly schedule: `/api/admin/monthly-schedule`, `/api/admin/monthly-schedule/months`, `/api/admin/monthly-schedule/:id`
- AI schedule: `/api/admin/ai-schedule/generate`, `/api/admin/ai-schedule/one-tap-generate`
- Group layout helper: `/api/admin/ai-groups/arrange`
- Time slots and rooms: `/api/admin/time-slots`, `/api/admin/rooms`
- Attendance/grades matrices: `/api/admin/attendance-grades/meta`, `/api/admin/attendance/table`, `/api/admin/grades/table`
- Attendance/grades sheets: `/api/admin/attendance-sheets/*`, `/api/admin/grades-sheets/*`
- Supporting CRUD/list: students, teachers, groups, cohorts, parent-groups, subjects
- Dashboard stats: `/api/admin/stats/*`
- Groups sheet status used by Groups screens: `/api/admin/students-sheets/groups/status`, `/api/admin/students-sheets/groups/sync`

Conflict detection remains on the backend. Creating a duplicate group/teacher/room slot returns the existing error, for example `Group already has a lesson at that time`. Database unique constraints `teacher_schedule_conflict`, `group_schedule_conflict`, and `room_schedule_conflict` are unchanged.

## Database tables used

- `Schedule`, `CalendarDay`, `TimeSlot`, `ScheduleEntry`
- `Group`, `ParentGroup`, `Cohort`
- `Student`, `StudentGroup`
- `Teacher`, `Department`, `Subject`, `Room`
- `Lesson`, `Attendance`
- `GradeBook`, `GradeRecord`
- `User`, `Permission`, `RolePermission`
- Attendance and grades Google Sheets sync/state tables when those integrations are enabled

No new tables were created. Production data was not migrated or rewritten.

## Features that could not be migrated as separate new work

These items were inspected and reported rather than invented:

1. **Dedicated student-facing timetable page**  
   The admin UI has group/month schedule views, not a separate student-login timetable page. Student schedule APIs exist on the backend (`/api/user/student/me/schedule/today` and related user routes), but the original admin Time Table section does not include a student portal. This extraction preserves the admin Time Table behavior.

2. **`/dashboard/schedule/create`**  
   The original schedule index links to this path, but the original admin app has no matching page. The extracted app keeps the same link and the same missing route.

3. **Separate database**  
   `timetable/backend` uses the existing UniFlow MySQL database. A second copy of the tables was not created, because that would split live schedule, attendance, and grades data.

4. **Production CORS for a new host**  
   Development CORS already allows any localhost port. The timetable backend production allow-list includes `http://localhost:3003`. A non-local production host needs that origin added to `timetable/backend` CORS. The original UniFlow backend CORS was left unchanged.

## Remaining configuration and integration requirements

- Provide `NEXT_PUBLIC_API_URL` for `timetable/backend`, default `http://localhost:3011`.
- Create `timetable/backend/.env` with `DATABASE_URL`, `JWT_SECRET`, `PORT=3011`, and optional Google Sheets credentials.
- Start `timetable/backend` before using the frontend. The original `backend/` process is not required for the timetable app.
- Use a real admin account from the shared user table.
- If Google Sheets attendance/grades sync is required, the backend must already have those integrations configured. This frontend only reuses the original sheets screens.
- If the app is deployed to a new production origin, update backend CORS.

## Verification performed

- Installed dependencies in `timetable/admin/`
- Production build succeeded and listed the extracted routes
- Timetable backend typecheck succeeded
- Timetable backend started on `http://localhost:3011` and `/health` returned OK
- Local frontend started on `http://localhost:3003` and called `http://localhost:3011`
- Login against the timetable backend succeeded
- Schedule month list loaded real March/April 2026 data from `timetable/backend`
- Conflict API rejected a duplicate group slot
- Attendance matrix loaded group `23C` / subject `Algorithms` with real students and lesson dates
- Grades matrix loaded the same group/subject with real students
- Students and classrooms pages loaded real records
- Attendance and grades sheets pages loaded
- Unauthenticated dashboard access redirected to login
- Original `admin/`, `backend/`, and `demo/` trees were not modified

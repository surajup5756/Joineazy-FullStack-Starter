# Joineazy: Student, Group & Assignment Management System

A role-based full-stack web app. Students form their own groups, add members, and confirm assignment submissions after uploading their work to OneDrive. Professors (admins) post assignments, target all students or specific groups, and track confirmations and analytics.

## Live links

| Item | Link |
|---|---|
| Frontend (Netlify) | https://joineazystudent.netlify.app |
| Backend API health check (Render) | https://joineazy-fullstack-starter.onrender.com/api/health |
| Source code (GitHub) | https://github.com/surajup5756/Joineazy-FullStack-Starter |
| Demo video | `<ADD-GOOGLE-DRIVE-LINK>` |

---

## 1. Overview

### Features

**Student**
- Register and log in
- Create a group and add members by student email or student ID (group leader only)
- View assignments posted by professors and open their OneDrive submission link
- Confirm a submission with a two-step check: "Yes, I have submitted", then "Confirm submission"
- Track group progress with progress bars and completion badges

**Professor (admin)**
- Create, edit, and delete own assignments (title, description, due date, OneDrive link, instructions, visibility, status)
- Target all students, specific groups, or individual students
- See confirmations per assignment and summary analytics

### Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18.3 (UMD build), Tailwind CSS (CDN), single `index.html`, no build step |
| Backend | Node.js 20+, Express 4, ES modules |
| Database | PostgreSQL 16 (Docker for local development, Neon for production) |
| Authentication | JWT bearer tokens, bcrypt password hashing |
| Validation | Zod |
| Security | Helmet, CORS allowlist, express-rate-limit |
| Hosting | Netlify (frontend), Render (API), Neon (PostgreSQL) |

---

## 2. Repository structure

```
.
├── docker-compose.yml          # Local PostgreSQL 16 container
├── README.md
├── backend/
│   ├── .env.example            # Environment variable template
│   ├── package.json
│   ├── schema.sql              # Tables, constraints and indexes
│   └── src/
│       ├── server.js           # Express app: middleware and route mounting
│       ├── db/
│       │   ├── pool.js         # Shared pg connection pool
│       │   └── seed.js         # Demo accounts
│       ├── middleware/
│       │   └── auth.js         # authenticate (JWT) and allowRoles (RBAC)
│       └── routes/
│           ├── auth.js
│           ├── groups.js
│           ├── assignments.js
│           ├── submissions.js
│           └── analytics.js
└── frontend/
    └── index.html              # Single-file React UI
```

---

## 3. Setup and run locally

### Prerequisites
- Node.js 20 or newer
- Docker Desktop (running)
- VS Code with the Live Server extension (optional, for serving the frontend)

### Step 1: Start PostgreSQL

From the project root:

```bash
docker compose up -d
```

`backend/schema.sql` runs automatically the first time the database volume is created. To rebuild the database from scratch (this deletes local data):

```bash
docker compose down -v
docker compose up -d
```

### Step 2: Configure and start the API

```bash
cd backend
cp .env.example .env          # Windows PowerShell: copy .env.example .env
npm install
npm run db:seed               # Creates the demo accounts (safe to run again)
npm run dev                   # API runs at http://localhost:4000
```

Edit `backend/.env` and replace `JWT_SECRET` with a long random string (32 characters or more) before running.

Check that the API and database are connected:

```
http://localhost:4000/api/health
```

Expected response: `{"status":"ok","database":"connected"}`

### Step 3: Open the frontend

Open `frontend/index.html` through VS Code Live Server, which serves it at `http://127.0.0.1:5500`. That origin is in the default CORS allowlist.

By default the UI calls `http://localhost:4000/api`. To point it at a different API, set `window.JOINEAZY_API_URL` in a `<script>` tag placed before the app script.

### Demo accounts

| Role | Email | Password | Login tab |
|---|---|---|---|
| Student | `student@joineazy.com` | `Student123` | Student |
| Professor | `admin@joineazy.com` | `Admin123` | Professor |

### Environment variables

| Variable | Example | Purpose |
|---|---|---|
| `PORT` | `4000` | Port the API listens on |
| `DATABASE_URL` | `postgresql://joineazy:joineazy_dev@localhost:5432/joineazy` | PostgreSQL connection string |
| `DATABASE_SSL` | `false` locally, `true` on Neon | Enables TLS for hosted databases |
| `JWT_SECRET` | 32+ random characters | Signs and verifies tokens. Never commit it |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime |
| `CORS_ORIGIN` | `https://joineazystudent.netlify.app,http://127.0.0.1:5500` | Comma-separated list of allowed frontend origins |

---

## 4. Architecture overview

```mermaid
flowchart LR
  subgraph Client["Browser"]
    UI["Frontend on Netlify<br/>React UMD + Tailwind<br/>single index.html"]
  end
  subgraph Server["Render"]
    API["Express API<br/>helmet, cors, rate limit,<br/>JWT, Zod validation"]
  end
  subgraph Data["Neon"]
    DB[("PostgreSQL 16")]
  end
  UI -- "HTTPS JSON with Bearer JWT" --> API
  API -- "pg Pool, parameterized SQL, TLS" --> DB
```

### Request lifecycle

1. The user submits the login form. The API checks the email, role, and bcrypt password hash, then returns a signed JWT containing the user's `id`, `role`, and `email`.
2. The frontend stores the token in `localStorage` under `joineazy_token`.
3. Every later request sends `Authorization: Bearer <token>`.
4. `authenticate` verifies the signature and expiry. Invalid or expired tokens get `401`.
5. `allowRoles` checks the role for routes that need one. Wrong roles get `403`.
6. The route runs SQL that is scoped to the caller, for example `created_by = $userId` or group membership checks.
7. The API returns JSON. Errors go through one central handler and always have the shape `{ "message": "..." }`.

### Backend layers

- **`server.js`** sets the middleware order: Helmet, CORS allowlist, JSON body limit (1 MB), rate limit on `/api/auth`, then the routers.
- **`middleware/auth.js`** provides `authenticate` (JWT check) and `allowRoles(...roles)` (role-based access).
- **`routes/`** holds one router per resource. Each router holds its own SQL and validation.
- **`db/pool.js`** creates one shared `pg` connection pool used by every route.
- **Central error handler** maps Zod validation errors to `400`, PostgreSQL unique violations (`23505`) to `409`, and all other errors to a generic `500`. Stack traces stay in the server logs.

---

## 5. Database schema and relationships

### Tables

| Table | Purpose | Key constraints |
|---|---|---|
| `users` | Students and professors | `email` and `student_employee_id` are unique. `role` is `student` or `admin` |
| `groups` | Student groups | `created_by` references the leader's user |
| `group_members` | Group membership (many-to-many) | Composite primary key `(group_id, user_id)`. `is_leader` marks the creator |
| `assignments` | Assignments posted by professors | `visibility` is `all`, `groups`, or `students`. `status` is `draft` or `published` |
| `assignment_groups` | Groups an assignment targets | Composite primary key `(assignment_id, group_id)` |
| `assignment_students` | Individual students an assignment targets | Composite primary key `(assignment_id, student_id)` |
| `submissions` | Student confirmation that they submitted | `UNIQUE (assignment_id, student_id)`, so each student confirms once per assignment |

All foreign keys use `ON DELETE CASCADE`, so deleting a user, group, or assignment removes its dependent rows.

Indexes: `group_members(user_id)`, `assignments(due_date)`, and `submissions(assignment_id)`.

### ER diagram

```mermaid
erDiagram
  USERS {
    uuid id PK
    varchar name
    varchar student_employee_id UK
    varchar email UK
    varchar department
    text password_hash
    varchar role "student / admin"
    timestamptz created_at
  }
  GROUPS {
    uuid id PK
    varchar name
    text description
    uuid created_by FK
    timestamptz created_at
  }
  GROUP_MEMBERS {
    uuid group_id PK, FK
    uuid user_id PK, FK
    boolean is_leader
    timestamptz joined_at
  }
  ASSIGNMENTS {
    uuid id PK
    varchar title
    text description
    text instructions
    timestamptz due_date
    text onedrive_url
    varchar visibility "all / groups / students"
    varchar status "draft / published"
    uuid created_by FK
    timestamptz created_at
    timestamptz updated_at
  }
  ASSIGNMENT_GROUPS {
    uuid assignment_id PK, FK
    uuid group_id PK, FK
  }
  ASSIGNMENT_STUDENTS {
    uuid assignment_id PK, FK
    uuid student_id PK, FK
  }
  SUBMISSIONS {
    uuid id PK
    uuid assignment_id FK
    uuid student_id FK
    timestamptz confirmed_at
  }

  USERS ||--o{ GROUPS : "creates"
  GROUPS ||--o{ GROUP_MEMBERS : "has"
  USERS ||--o{ GROUP_MEMBERS : "belongs to"
  USERS ||--o{ ASSIGNMENTS : "posts"
  ASSIGNMENTS ||--o{ ASSIGNMENT_GROUPS : "targets"
  GROUPS ||--o{ ASSIGNMENT_GROUPS : "receives"
  ASSIGNMENTS ||--o{ ASSIGNMENT_STUDENTS : "targets"
  USERS ||--o{ ASSIGNMENT_STUDENTS : "receives"
  ASSIGNMENTS ||--o{ SUBMISSIONS : "has"
  USERS ||--o{ SUBMISSIONS : "confirms"
```

### Relationships in words

- A **user** (student or admin) can create many **groups**. Each group records its creator as leader.
- **Groups and users** are linked through `group_members`. A student can belong to many groups, and a group has many members.
- An **assignment** is posted by one admin. It can target many groups through `assignment_groups`, and many individual students through `assignment_students`.
- A **submission** links one student to one assignment. The unique constraint stops a student from confirming the same assignment twice.

---

## 6. API reference

Base path: `/api`

All endpoints except `GET /api/health`, `POST /api/auth/register`, and `POST /api/auth/login` need this header:

```
Authorization: Bearer <token>
```

Errors return JSON with a `message` field:

```json
{ "message": "Assignment not found" }
```

| Status | Meaning |
|---|---|
| 400 | Validation failed, or a required field is missing |
| 401 | Token missing, invalid, or expired |
| 403 | Your role is not allowed to do this |
| 404 | Not found, or the record belongs to another user |
| 409 | Duplicate record (email, student ID, or repeated confirmation) |
| 429 | Too many requests to `/api/auth` (limit: 100 per 15 minutes) |
| 500 | Unexpected server error |

### Health

| Method | Endpoint | Access | Response |
|---|---|---|---|
| GET | `/api/health` | Public | `{ "status": "ok", "database": "connected" }`. Returns `503` with `"disconnected"` if the database is unreachable |

### Auth

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create a student or admin account |
| POST | `/api/auth/login` | Public | Log in and receive a JWT |
| GET | `/api/auth/me` | Signed in | Return the current user |

**`POST /api/auth/register`** body:

```json
{
  "name": "Alex Morgan",
  "studentOrEmployeeId": "2024-0142",
  "email": "alex@example.com",
  "department": "Computer Science",
  "password": "Student123",
  "role": "student"
}
```

Validation: `name` 3 to 100 characters, `studentOrEmployeeId` 3 to 40, `department` 2 to 120, `password` 8 to 100, `role` is `student` or `admin`. Returns `201` with `{ "message", "user" }`. Returns `409` if the email or ID is already registered.

**`POST /api/auth/login`** body: `{ "email", "password", "role" }`. Returns `200`:

```json
{
  "token": "eyJhbGciOi...",
  "user": {
    "id": "uuid",
    "name": "Alex Morgan",
    "email": "student@joineazy.com",
    "studentOrEmployeeId": "2024-0142",
    "department": "Computer Science",
    "role": "student"
  }
}
```

Returns `401` for a wrong password, unknown email, or a role that does not match the account.

### Groups

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/groups` | Signed in | Students see groups they belong to. Admins see all groups. Each group includes its `members` |
| POST | `/api/groups` | Student | Create a group. The creator becomes the leader |
| POST | `/api/groups/:id/members` | Student (leader) | Add a student by email or student ID |
| DELETE | `/api/groups/:id/members/:userId` | Student (leader) | Remove a non-leader member |

**`POST /api/groups`** body: `{ "name", "description"?, "memberIds"? }`. `name` must be at least 3 characters. `memberIds` is an optional list of student user IDs. Returns `201` with `{ "group" }`.

**`POST /api/groups/:id/members`** body: `{ "emailOrId" }`. Matches a student by email or student ID. Returns `201` with `"Member added"`. Returns `404` if the group is not yours or the student does not exist.

### Assignments

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/assignments` | Signed in | Published assignments. Admins also see their own drafts. Includes `professor` name and `group_ids` |
| POST | `/api/assignments` | Admin | Create an assignment |
| PATCH | `/api/assignments/:id` | Admin (owner) | Partial update |
| DELETE | `/api/assignments/:id` | Admin (owner) | Delete an assignment |

**`POST /api/assignments`** body:

```json
{
  "title": "Peer Review Reflection",
  "description": "Reflect on the feedback your group received.",
  "instructions": "One page, individual submission.",
  "dueDate": "2026-12-31T18:00:00Z",
  "oneDriveUrl": "https://onedrive.live.com/...",
  "visibility": "groups",
  "groupIds": ["group-uuid"]
}
```

`title`, `description`, `dueDate`, and `oneDriveUrl` are required. `visibility` defaults to `all`. Returns `201` with `{ "assignment" }`.

**`PATCH /api/assignments/:id`** accepts any subset of `title`, `description`, `dueDate`, `oneDriveUrl`, `instructions`, `status` (`draft` or `published`), and `visibility`. Returns `404` if the assignment is not yours.

### Submissions (two-step confirmation)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/submissions` | Student or admin | Students see their own confirmations. Admins see confirmations for their assignments |
| POST | `/api/submissions/:assignmentId/confirm` | Student | Confirm that the student submitted the assignment |

**`POST /api/submissions/:assignmentId/confirm`** requires an explicit confirmation flag:

```json
{ "confirmed": true }
```

The checks run in this order:
1. `404` if the assignment does not exist or is not published
2. `400` if `confirmed` is not exactly `true`
3. `409` if the student already confirmed this assignment
4. `201` with `{ "submission", "message": "Submission confirmed" }` on success

### Analytics

| Method | Endpoint | Access | Response fields |
|---|---|---|---|
| GET | `/api/analytics` | Admin | `publishedAssignments`, `confirmedSubmissions` (for the admin's assignments), `groups` (total groups) |

---

## 7. Key design and implementation decisions

1. **Separate frontend and backend.** The frontend is static and deploys on its own. The API is the only component that touches the database, so the database is never exposed to the browser.

2. **Raw SQL with `pg`, no ORM.** The schema is small and explicit. Every query is parameterized, which prevents SQL injection, and the joins are easy to review during the interview.

3. **Stateless JWT with the role inside the token.** No session table is needed. Every protected route checks the signature and expiry, then checks the role. The trade-off is that a token stays valid until it expires (1 day by default), with no server-side revocation.

4. **Authorization in two places.** `allowRoles` blocks the wrong role. SQL filters such as `created_by = $userId` and group membership checks stop a professor from editing another professor's assignments and a student from editing a group they do not lead. Records that belong to someone else return `404`, so the API does not reveal that they exist.

5. **Two-step confirmation enforced on the server.** The UI asks the student twice. The API also requires `"confirmed": true` in the request body, so a single accidental request is rejected with `400`.

6. **Normalized schema with junction tables.** Group membership and assignment targeting are many-to-many relationships, so they use `group_members`, `assignment_groups`, and `assignment_students`. The `UNIQUE (assignment_id, student_id)` constraint on `submissions` makes confirmation idempotent at the database level.

7. **Group creation in a transaction.** The group row, the leader membership, and the initial members are written in one transaction, so they are saved together.

8. **Password and secret handling.** Passwords are hashed with bcrypt at cost 12. Secrets come from environment variables. `.env` is never committed. Only `.env.example` is in the repository.

9. **Hardening middleware.** Helmet sets secure HTTP headers. CORS only allows origins listed in `CORS_ORIGIN`. The JSON body is limited to 1 MB. `/api/auth` is rate limited to 100 requests per 15 minutes per client IP.

10. **Frontend without a build step.** The supplied UI is kept as one HTML file that can be deployed as static files. The trade-off is that the Tailwind CDN and the React UMD build are not ideal for production. Moving to a Vite build is the next step.

11. **Token storage in `localStorage`.** This is simple for a single-page app that calls an API on a different domain. The trade-off is that any script running on the page can read the token, which is an XSS risk. `httpOnly` cookies with `SameSite` would be safer, and that is a planned improvement.

12. **Submissions record confirmation, not files.** Students upload their work to OneDrive, and the app records that they confirmed the submission. This matches the scope of the brief.

---

## 8. Deployment

### Frontend: Netlify

- Deploy the `frontend/` folder as a static site. No build command is needed.
- Set the API base URL in `index.html` before the app script:

```html
<script>window.JOINEAZY_API_URL = 'https://joineazy-fullstack-starter.onrender.com/api';</script>
```

- Netlify provides HTTPS and a stable URL with zero configuration.

### Backend: Render

| Setting | Value |
|---|---|
| Service type | Web Service (Node) |
| Root directory | `backend` |
| Build command | `npm install` |
| Start command | `npm start` |

Environment variables set in Render:

| Key | Value |
|---|---|
| `DATABASE_URL` | Neon connection string (direct, not pooled) |
| `DATABASE_SSL` | `true` |
| `JWT_SECRET` | Long random string |
| `JWT_EXPIRES_IN` | `1d` |
| `CORS_ORIGIN` | `https://joineazystudent.netlify.app` |

Render runs the service behind a proxy, so `server.js` must trust the proxy. Add this line right after `const app = express();`:

```js
app.set('trust proxy', 1);
```

Without it, the rate limiter sees the proxy's IP for every user and can block everyone at once.

Free Render instances sleep after a period of inactivity. The first request after sleep can take 30 to 60 seconds.

### Database option: Render PostgreSQL

Render PostgreSQL is a managed PostgreSQL service hosted on the same platform as the API. It was the first hosted database tried for this project. It was later replaced with Neon.

**What it provides**

- A managed PostgreSQL instance. Automatic backups are available on paid plans.
- Two connection strings. The **Internal Database URL** works only from services in the same Render region, such as the API. The **External Database URL** works from outside Render, such as a laptop running `psql` or the seed script.
- SSL is required for external connections.

**Plan limits**

- Free instances expire 30 days after creation unless they are upgraded.
- Free instances do not include automatic backups.
- Paid instances include backups and more resources.

**Why Neon was used instead**

- The first hosted database attempt used Render PostgreSQL, but the schema was never applied to it. Login failed with `relation "users" does not exist`, even though `/api/health` returned `"connected"`. The health check runs `SELECT 1`, which succeeds on any database, so it does not prove that the tables exist.
- Neon's free plan does not have the 30-day expiry. Its SQL editor also makes it easy to apply the schema and demo data without extra local setup.

**Using Render PostgreSQL instead**

1. Create a PostgreSQL instance in the same region as the Render web service.
2. Apply the schema from your machine with the psql client, using the External Database URL:
   ```bash
   psql "<EXTERNAL_DATABASE_URL>" -f backend/schema.sql
   ```
3. Seed the demo users locally. In `backend/.env`, set `DATABASE_URL` to the External URL and `DATABASE_SSL=true`, then run `npm run db:seed`.
4. In the Render web service, set `DATABASE_URL` to the Internal Database URL. If the API logs an SSL error, set `DATABASE_SSL=true`.
5. Confirm the setup with `/api/health` and a login with a demo account. The health check alone does not confirm that the schema exists.

### Database: Neon

- Project on AWS Asia Pacific (Singapore), branch `production`, database `neondb`.
- Schema applied by running `backend/schema.sql` in the Neon SQL Editor.
- Demo accounts can be created with the seed script (`npm run db:seed` with `DATABASE_SSL=true` and the Neon URL in `backend/.env`), or with this SQL:

```sql
INSERT INTO users (name, student_employee_id, email, department, password_hash, role)
VALUES
  ('Alex Morgan', '2024-0142', 'student@joineazy.com', 'Computer Science', crypt('Student123', gen_salt('bf', 12)), 'student'),
  ('Dr. Priya Raman', 'PRF-1024', 'admin@joineazy.com', 'Computer Science', crypt('Admin123', gen_salt('bf', 12)), 'admin')
ON CONFLICT (email) DO NOTHING;
```

- SSL is enabled with `rejectUnauthorized: false` to keep the starter simple. A production setup should verify Neon's certificate.

### Why these platforms

- **Netlify** serves the static frontend with HTTPS and no configuration.
- **Render** runs the Node API with environment-based configuration. The trade-off is cold starts on the free tier.
- **Neon** provides PostgreSQL on a free tier. Render's free PostgreSQL instances expire after 30 days, so the database is hosted on Neon instead.
- **Docker** runs PostgreSQL for local development. The API and frontend are deployed directly to Render and Netlify rather than as containers.

---

## 9. Current status and known limitations

### Status

| Area | Backend API | Frontend |
|---|---|---|
| Register and login | Implemented | Connected to API |
| Groups and members | Implemented | Browser demo data, API wiring in progress |
| Assignments | Implemented | Browser demo data, API wiring in progress |
| Submission confirmation | Implemented | Browser demo data, API wiring in progress |
| Analytics | Implemented | Browser demo data, API wiring in progress |

### Known limitations

- **Frontend data for groups, assignments, submissions, and analytics** is still stored in the browser's `localStorage`. The API endpoints exist, but these screens do not call them yet, so changes are not shared across users.
- **Assignment visibility is not enforced for students yet.** `visibility`, `assignment_groups`, and `assignment_students` are stored, but `GET /api/assignments` returns all published assignments to every student.
- **Analytics are summary counts only.** Per-group and per-student breakdowns are not implemented yet.
- **No automated tests** are included.
- **Demo credentials are public** in this README. Change them before using the app with real data.

---

## 10. AI usage disclosure

Approximately 30 to 45 percent of the development work on this project was done with AI assistance. AI was used for:

- Debugging deployment and connection problems, including CORS, environment variables, and the database connection on Render and Neon
- Writing and checking the SQL for the schema, indexes, and demo data
- Reviewing backend routes for bus and inconsistencies
- Drafting and editing documentation, including this README

# Joineazy Full-Stack Starter

This project keeps the supplied Joineazy browser UI and adds a Node.js/Express API, PostgreSQL schema, JWT authentication, role checks, and Docker-based local database.

## Stack
- Frontend: supplied React-in-browser UI with Tailwind CDN
- Backend: Node.js + Express
- Database: PostgreSQL 16
- Auth: bcrypt password hashing + JWT bearer tokens
- Local DB: Docker Compose

## 1. Requirements
Install Node.js 20+ and Docker Desktop. Start Docker Desktop before running the database.

## 2. Start PostgreSQL
From the project root:
```bash
docker compose up -d
```
The schema is initialized automatically on first database creation.

## 3. Start API
```bash
cd backend
copy .env.example .env
npm install
npm run db:seed
npm run dev
```
On PowerShell, `copy .env.example .env` works. Edit `.env` and replace `JWT_SECRET` with a long random secret before sharing/deploying.

API health check: http://localhost:4000/api/health

## 4. Start frontend
The provided UI is a single HTML file and can be opened through VS Code Live Server (recommended) at http://127.0.0.1:5500, or any static web server. Its API base defaults to http://localhost:4000/api.
For Vite hosting, put `frontend/index.html` in a Vite project root and run Vite; otherwise use Live Server. Keep the API terminal and database running.

## Demo accounts
- Student: student@joineazy.com / Student123
- Admin/Professor: admin@joineazy.com / Admin123

Demo users are inserted by `npm run db:seed`.

## API endpoints
All endpoints except health and auth login/register require `Authorization: Bearer <JWT>`.

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | API and DB status |
| POST | `/api/auth/register` | Public | Register student/admin |
| POST | `/api/auth/login` | Public | Login and receive JWT |
| GET | `/api/auth/me` | Any signed-in user | Current user |
| GET/POST | `/api/groups` | Student/any | List visible groups / create group |
| POST | `/api/groups/:id/members` | Student | Add member by email or student ID (leader only) |
| DELETE | `/api/groups/:id/members/:userId` | Student | Remove non-leader member (leader only) |
| GET/POST | `/api/assignments` | Any/Admin | List / create assignment |
| PATCH/DELETE | `/api/assignments/:id` | Admin | Update / delete own assignment |
| GET | `/api/submissions` | Student/Admin | View relevant confirmations |
| POST | `/api/submissions/:assignmentId/confirm` | Student | Confirm after explicit second-step confirmation |
| GET | `/api/analytics` | Admin | Summary analytics |

## Database relationships
- `users` has Student/Admin roles.
- `groups.created_by` references the student group leader.
- `group_members` joins users to groups (many-to-many).
- `assignments.created_by` references the professor/admin.
- `assignment_groups` assigns an assignment to selected groups.
- `assignment_students` supports individual student targeting.
- `submissions` records one confirmation per assignment/student.

## Important implementation note
The uploaded `student.zip` contained a single `joineazy.html` file. I preserved its UI and connected its registration/login forms to the JWT API. The REST API and PostgreSQL schema for groups, assignments, membership and submission confirmations are included. The existing UI's remaining demo data actions still need to be switched from browser state to these API endpoints before claiming every workflow is database-backed. The project is therefore a full-stack integration starter, not yet a fully completed production deployment.

## Security notes
- Passwords are stored as bcrypt hashes, never plaintext.
- JWT secret must be changed before deployment.
- Configure CORS to the deployed frontend origin.
- Do not expose PostgreSQL publicly; use a managed database or private network.

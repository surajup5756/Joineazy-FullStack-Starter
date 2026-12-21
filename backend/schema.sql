CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS users(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 name VARCHAR(100) NOT NULL,
 student_employee_id VARCHAR(40) NOT NULL UNIQUE,
 email VARCHAR(180) NOT NULL UNIQUE,
 department VARCHAR(120) NOT NULL,
 password_hash TEXT NOT NULL,
 role VARCHAR(10) NOT NULL CHECK(role IN ('student','admin')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS groups(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 name VARCHAR(120) NOT NULL,
 description TEXT DEFAULT '',
 created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS group_members(
 group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 is_leader BOOLEAN NOT NULL DEFAULT false,
 joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(group_id,user_id)
);
CREATE TABLE IF NOT EXISTS assignments(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 title VARCHAR(180) NOT NULL,
 description TEXT NOT NULL,
 instructions TEXT DEFAULT '',
 due_date TIMESTAMPTZ NOT NULL,
 onedrive_url TEXT NOT NULL,
 visibility VARCHAR(12) NOT NULL DEFAULT 'all' CHECK(visibility IN ('all','groups','students')),
 status VARCHAR(12) NOT NULL DEFAULT 'published' CHECK(status IN ('draft','published')),
 created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS assignment_groups(
 assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
 group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
 PRIMARY KEY(assignment_id,group_id)
);
CREATE TABLE IF NOT EXISTS assignment_students(
 assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
 student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 PRIMARY KEY(assignment_id,student_id)
);
CREATE TABLE IF NOT EXISTS submissions(
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
 student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 confirmed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(assignment_id,student_id)
);
CREATE INDEX IF NOT EXISTS idx_group_members_user ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_assignments_due ON assignments(due_date);
CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON submissions(assignment_id);

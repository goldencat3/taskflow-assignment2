# TaskFlow — Assignment 2

**TaskFlow** is a full-stack project management workspace built for **Assignment 2**. It provides a role-aware collaboration environment where authenticated users can create projects, manage project membership, track tasks, and discuss work items through task-level comments.

The application is implemented on top of the provided Manus full-stack template using **React 19**, **Tailwind CSS 4**, **Express**, **tRPC 11**, **Drizzle ORM**, and **Manus OAuth**. The result is a single integrated project with end-to-end typed contracts, database-backed collaboration, and a delivery-oriented dashboard experience.

## Project Scope

The delivered application covers the core requirements of a lightweight team delivery platform.

| Capability | What is implemented |
| --- | --- |
| Authentication | Manus OAuth login flow with protected application access |
| System roles | `admin` and `member` roles enforced in backend permissions |
| Projects | Create, update, delete, list, and track project status and due dates |
| Membership | Add members to projects, change project-level role, and remove members |
| Tasks | Create, update, delete, assign, filter, and sort tasks |
| Comments | Add and remove task comments with permission checks |
| Dashboard | Summary metrics, upcoming due dates, recent activity, and active work views |
| Profile | Account summary with assigned-task snapshot |
| Testing | Vitest coverage for authentication logout flow and authorization rules |

## Architecture Overview

TaskFlow uses the template's recommended four-layer development model.

| Layer | Responsibility | Main files |
| --- | --- | --- |
| Database schema | Defines tables, enums, and relations for users, projects, memberships, tasks, and comments | `drizzle/schema.ts` |
| Data helpers | Encapsulates database reads and writes used by procedures | `server/db.ts` |
| API contracts | Exposes type-safe backend procedures through feature-split routers | `server/routers.ts`, `server/routers/*.ts` |
| Frontend | Implements the dashboard shell and task/project/profile experiences | `client/src/App.tsx`, `client/src/components/DashboardLayout.tsx`, `client/src/pages/*.tsx` |

## Implemented Data Model

The project domain is centered around collaborative delivery management.

| Entity | Purpose |
| --- | --- |
| `users` | Stores authenticated workspace users and their system role |
| `projects` | Stores project metadata including status, description, and due date |
| `project_members` | Stores membership links and project-level roles (`owner`, `manager`, `member`) |
| `tasks` | Stores project tasks including status, priority, assignee, creator, and due date |
| `comments` | Stores task discussion entries authored by users |

### Enum values used in the app

| Enum | Values |
| --- | --- |
| System role | `admin`, `member` |
| Project status | `planning`, `active`, `completed`, `archived` |
| Project member role | `owner`, `manager`, `member` |
| Task status | `todo`, `in_progress`, `done` |
| Task priority | `low`, `medium`, `high` |

## Backend Design

The backend is split by feature to keep contracts focused and maintainable.

| Router file | Responsibility |
| --- | --- |
| `server/routers/auth.ts` | Current-user state and logout-related procedures |
| `server/routers/projects.ts` | Project CRUD, dashboard summary, user directory, and membership management |
| `server/routers/tasks.ts` | Task list, create, update, and delete procedures |
| `server/routers/comments.ts` | Task comment list, create, and delete procedures |

Authorization is centralized in `server/permissions.ts`. The permission layer ensures that only authorized users can view or manage projects, tasks, and comments. Admin users can moderate globally, while project members inherit access based on project membership and project-level role.

## Frontend Experience

The interface is designed as a responsive internal productivity tool using the template's sidebar layout pattern.

| Page | Purpose |
| --- | --- |
| `/` | Overview dashboard with metrics, due dates, recent activity, and quick access |
| `/projects` | Project creation, editing, status management, and membership administration |
| `/tasks` | Task creation, filtering, sorting, assignment, and in-context discussion dialogs |
| `/profile` | Authenticated user summary and assigned-work snapshot |

The UI uses a refined dark theme, custom typography, responsive card layouts, loading placeholders, empty states, and defensive error presentation through the existing error boundary.

## Setup Instructions

### 1. Install dependencies

```bash
pnpm install
```

### 2. Start the development server

```bash
pnpm dev
```

### 3. Run tests

```bash
pnpm test
```

## Database Workflow

This project follows the template's schema-first workflow.

1. Update `drizzle/schema.ts`.
2. Generate a migration with `pnpm drizzle-kit generate`.
3. Apply the generated SQL to the database.
4. Keep schema, migration files, and live database state aligned.

The current project includes generated migration artifacts under the `drizzle/` directory, including the follow-up enum correction needed to align the system role contract with `member` instead of `user`.

## Validation Completed

The project was validated through the built-in development workflow.

| Validation item | Status |
| --- | --- |
| TypeScript health check | Passed |
| Language service errors | None reported |
| Development server | Running successfully |
| Backend Vitest suite | Passed (`pnpm test`: 2 files, 8 tests) |
| Role terminology correction | Applied from `user/admin` to `member/admin` |

## Key Files for Review

| File | Why it matters |
| --- | --- |
| `todo.md` | Tracks the implementation scope and delivery checklist |
| `drizzle/schema.ts` | Source of truth for the TaskFlow data model |
| `server/db.ts` | Query and mutation helper implementations |
| `server/permissions.ts` | Authorization rules |
| `server/permissions.test.ts` | RBAC coverage |
| `client/src/components/DashboardLayout.tsx` | Shared responsive application shell |
| `client/src/pages/Home.tsx` | Overview dashboard |
| `client/src/pages/Projects.tsx` | Project management UI |
| `client/src/pages/Tasks.tsx` | Task management and comments UI |
| `client/src/pages/Profile.tsx` | Profile and assigned-work view |

## Notes

This application is designed as a strong submission baseline for the assignment rather than as a production SaaS deployment. It emphasizes clean structure, typed contracts, role-aware collaboration, and a polished user experience within the constraints of the provided template.

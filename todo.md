# Project TODO

- [x] Define the full database schema for users, projects, project_members, tasks, and comments with the required enums and foreign key relationships
- [x] Generate and apply the database migration for the project management domain model
- [x] Split the backend tRPC routers by feature into auth, projects, tasks, and comments while preserving system routes
- [x] Implement Manus OAuth authentication flow with protected routes and system-level role-based access control for admin and member
- [x] Implement project CRUD with exact project status labels planning, active, completed, and archived, plus due dates
- [x] Implement project member management with add, remove, and project-level roles owner, manager, and member
- [x] Implement task CRUD with assignment, exact priority labels low, medium, and high, and exact task status labels todo, in_progress, and done
- [x] Implement task comments with create and delete actions on individual tasks
- [x] Implement a dashboard page with summary cards for total projects, tasks by status, upcoming due dates, and recent activity
- [x] Implement task filtering and sorting by status, priority, assignee, and due date
- [x] Evaluate and use the existing dashboard layout components where appropriate for a responsive sidebar application shell
- [x] Build a responsive sidebar layout with explicitly labeled navigation sections Projects, Tasks, and Profile
- [x] Design a polished visual system with refined typography, balanced whitespace, and cohesive professional UI details across screens
- [x] Add frontend pages and interactions for dashboard, projects, tasks, and profile with clear loading, empty, and error states
- [x] Add database helpers for project, membership, task, comment, and dashboard queries
- [x] Add Vitest coverage for critical router behavior and permissions
- [x] Write a professional README tailored to the submitted Assignment 2 project
- [x] Verify the application status, run tests, and prepare the project for delivery

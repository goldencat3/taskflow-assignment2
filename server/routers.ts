import { systemRouter } from "./_core/systemRouter";
import { router } from "./_core/trpc";
import { authRouter } from "./routers/auth";
import { commentsRouter } from "./routers/comments";
import { projectsRouter } from "./routers/projects";
import { tasksRouter } from "./routers/tasks";

export const appRouter = router({
  system: systemRouter,
  auth: authRouter,
  projects: projectsRouter,
  tasks: tasksRouter,
  comments: commentsRouter,
});

export type AppRouter = typeof appRouter;

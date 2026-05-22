import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { createTask, deleteTask, listTasksForUser, updateTask } from "../db";
import { requireProjectAccess, requireTaskManagement } from "../permissions";

const taskStatusSchema = z.enum(["todo", "in_progress", "done"]);
const taskPrioritySchema = z.enum(["low", "medium", "high"]);

const taskMutationInput = z.object({
  projectId: z.number().int().positive(),
  title: z.string().min(2).max(200),
  description: z.string().max(5000).nullable().optional(),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  dueDate: z.date().nullable().optional(),
  assigneeUserId: z.number().int().positive().nullable().optional(),
});

export const tasksRouter = router({
  list: protectedProcedure
    .input(
      z
        .object({
          projectId: z.number().int().positive().optional(),
          status: taskStatusSchema.optional(),
          priority: taskPrioritySchema.optional(),
          assigneeUserId: z.number().int().positive().optional(),
          sortBy: z.enum(["dueDate", "priority", "updatedAt", "createdAt"]).optional(),
          sortDirection: z.enum(["asc", "desc"]).optional(),
        })
        .optional(),
    )
    .query(({ ctx, input }) => listTasksForUser(ctx.user, input ?? {})),

  create: protectedProcedure.input(taskMutationInput).mutation(async ({ ctx, input }) => {
    await requireProjectAccess(ctx.user, input.projectId);
    const created = await createTask({ ...input, createdByUserId: ctx.user.id });
    if (!created) {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to create task." });
    }
    return { success: true, taskId: created.id } as const;
  }),

  update: protectedProcedure
    .input(
      taskMutationInput
        .omit({ projectId: true })
        .partial()
        .extend({ taskId: z.number().int().positive() }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireTaskManagement(ctx.user, input.taskId);
      const updated = await updateTask(input.taskId, input);
      return { success: true, task: updated } as const;
    }),

  delete: protectedProcedure
    .input(z.object({ taskId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      await requireTaskManagement(ctx.user, input.taskId);
      await deleteTask(input.taskId);
      return { success: true } as const;
    }),
});

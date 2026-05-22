import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { createComment, deleteComment, listCommentsForTask } from "../db";
import { requireCommentDeletion, requireTaskAccess } from "../permissions";

export const commentsRouter = router({
  list: protectedProcedure
    .input(z.object({ taskId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      await requireTaskAccess(ctx.user, input.taskId);
      return listCommentsForTask(input.taskId);
    }),

  create: protectedProcedure
    .input(z.object({ taskId: z.number().int().positive(), content: z.string().min(1).max(3000) }))
    .mutation(async ({ ctx, input }) => {
      await requireTaskAccess(ctx.user, input.taskId);
      const created = await createComment({
        taskId: input.taskId,
        content: input.content,
        authorUserId: ctx.user.id,
      });
      if (!created) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to create comment." });
      }
      return { success: true, commentId: created.id } as const;
    }),

  delete: protectedProcedure
    .input(z.object({ commentId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      await requireCommentDeletion(ctx.user, input.commentId);
      await deleteComment(input.commentId);
      return { success: true } as const;
    }),
});

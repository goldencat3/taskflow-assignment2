import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  addOrUpdateProjectMember,
  createProject,
  deleteProject,
  getDashboardSummary,
  getProjectMembers,
  getProjectMembership,
  getUsersDirectory,
  listProjectsForUser,
  removeProjectMember,
  updateProject,
} from "../db";
import { isAdmin, requireProjectManagement, requireProjectOwnership } from "../permissions";

const projectStatusSchema = z.enum(["planning", "active", "completed", "archived"]);
const projectRoleSchema = z.enum(["owner", "manager", "member"]);

const projectMutationInput = z.object({
  name: z.string().min(2).max(160),
  description: z.string().max(5000).nullable().optional(),
  status: projectStatusSchema,
  dueDate: z.date().nullable().optional(),
});

export const projectsRouter = router({
  list: protectedProcedure.query(({ ctx }) => listProjectsForUser(ctx.user)),

  dashboard: protectedProcedure.query(({ ctx }) => getDashboardSummary(ctx.user)),

  directory: protectedProcedure.query(async () => {
    const users = await getUsersDirectory();
    return users.filter(user => Boolean(user.email || user.name));
  }),

  create: protectedProcedure.input(projectMutationInput).mutation(async ({ ctx, input }) => {
    const created = await createProject(ctx.user.id, input);
    if (!created) {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to create project." });
    }
    return { success: true, projectId: created.id } as const;
  }),

  update: protectedProcedure
    .input(projectMutationInput.partial().extend({ projectId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      await requireProjectManagement(ctx.user, input.projectId);
      const updated = await updateProject(input.projectId, input);
      return { success: true, project: updated } as const;
    }),

  delete: protectedProcedure
    .input(z.object({ projectId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      await requireProjectOwnership(ctx.user, input.projectId);
      await deleteProject(input.projectId);
      return { success: true } as const;
    }),

  addMember: protectedProcedure
    .input(
      z.object({
        projectId: z.number().int().positive(),
        userId: z.number().int().positive(),
        role: projectRoleSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const access = await requireProjectManagement(ctx.user, input.projectId);
      if (!isAdmin(ctx.user) && access.membershipRole !== "owner" && input.role === "owner") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Only owners or admins can add another owner." });
      }

      await addOrUpdateProjectMember(input);
      const members = await getProjectMembers(input.projectId);
      return { success: true, members } as const;
    }),

  updateMemberRole: protectedProcedure
    .input(
      z.object({
        projectId: z.number().int().positive(),
        userId: z.number().int().positive(),
        role: projectRoleSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const access = await requireProjectManagement(ctx.user, input.projectId);
      const targetMembership = await getProjectMembership(input.projectId, input.userId);
      if (!targetMembership) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Project member not found." });
      }

      if (!isAdmin(ctx.user) && access.membershipRole !== "owner") {
        if (targetMembership.role === "owner" || input.role === "owner") {
          throw new TRPCError({ code: "FORBIDDEN", message: "Only owners or admins can change owner roles." });
        }
      }

      const allMembers = await getProjectMembers(input.projectId);
      const ownerCount = allMembers.filter(member => member.role === "owner").length;
      if (targetMembership.role === "owner" && input.role !== "owner" && ownerCount <= 1) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Each project must keep at least one owner." });
      }

      await addOrUpdateProjectMember(input);
      const members = await getProjectMembers(input.projectId);
      return { success: true, members } as const;
    }),

  removeMember: protectedProcedure
    .input(z.object({ projectId: z.number().int().positive(), userId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const access = await requireProjectManagement(ctx.user, input.projectId);
      const targetMembership = await getProjectMembership(input.projectId, input.userId);
      if (!targetMembership) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Project member not found." });
      }

      if (!isAdmin(ctx.user) && access.membershipRole !== "owner" && targetMembership.role === "owner") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Only owners or admins can remove another owner." });
      }

      const allMembers = await getProjectMembers(input.projectId);
      const ownerCount = allMembers.filter(member => member.role === "owner").length;
      if (targetMembership.role === "owner" && ownerCount <= 1) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Each project must keep at least one owner." });
      }

      await removeProjectMember(input.projectId, input.userId);
      const members = await getProjectMembers(input.projectId);
      return { success: true, members } as const;
    }),
});

import { TRPCError } from "@trpc/server";
import type { ProjectMemberRole, User } from "../drizzle/schema";
import {
  getCommentById,
  getProjectById,
  getProjectMembership,
  getTaskById,
} from "./db";

function forbid(message: string): never {
  throw new TRPCError({ code: "FORBIDDEN", message });
}

export function isAdmin(user: User) {
  return user.role === "admin";
}

export async function requireProjectAccess(user: User, projectId: number) {
  const project = await getProjectById(projectId);
  if (!project) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Project not found." });
  }

  if (isAdmin(user)) {
    return { project, membership: null, membershipRole: null as ProjectMemberRole | null };
  }

  const membership = await getProjectMembership(projectId, user.id);
  if (!membership) {
    forbid("You do not have access to this project.");
  }

  return { project, membership, membershipRole: membership.role };
}

export async function requireProjectManagement(user: User, projectId: number) {
  const access = await requireProjectAccess(user, projectId);

  if (isAdmin(user)) return access;
  if (access.membershipRole === "owner" || access.membershipRole === "manager") return access;

  forbid("You do not have permission to manage this project.");
}

export async function requireProjectOwnership(user: User, projectId: number) {
  const access = await requireProjectAccess(user, projectId);

  if (isAdmin(user)) return access;
  if (access.membershipRole === "owner") return access;

  forbid("Only project owners or admins can perform this action.");
}

export async function requireTaskAccess(user: User, taskId: number) {
  const task = await getTaskById(taskId);
  if (!task) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Task not found." });
  }

  const access = await requireProjectAccess(user, task.projectId);
  return { task, ...access };
}

export async function requireTaskManagement(user: User, taskId: number) {
  const access = await requireTaskAccess(user, taskId);

  if (isAdmin(user)) return access;
  if (access.membershipRole === "owner" || access.membershipRole === "manager") return access;
  if (access.task.createdByUserId === user.id) return access;
  if (access.task.assigneeUserId === user.id) return access;

  forbid("You do not have permission to manage this task.");
}

export async function requireCommentDeletion(user: User, commentId: number) {
  const comment = await getCommentById(commentId);
  if (!comment) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Comment not found." });
  }

  const taskAccess = await requireTaskAccess(user, comment.taskId);

  if (isAdmin(user)) return { comment, ...taskAccess };
  if (comment.authorUserId === user.id) return { comment, ...taskAccess };
  if (taskAccess.membershipRole === "owner" || taskAccess.membershipRole === "manager") {
    return { comment, ...taskAccess };
  }

  forbid("You do not have permission to delete this comment.");
}

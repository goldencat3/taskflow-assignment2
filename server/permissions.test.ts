import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import type { User } from "../drizzle/schema";

const dbMocks = vi.hoisted(() => ({
  getProjectById: vi.fn(),
  getProjectMembership: vi.fn(),
  getTaskById: vi.fn(),
  getCommentById: vi.fn(),
}));

vi.mock("./db", () => dbMocks);

import {
  isAdmin,
  requireCommentDeletion,
  requireProjectAccess,
  requireProjectManagement,
  requireProjectOwnership,
  requireTaskManagement,
} from "./permissions";

const adminUser: User = {
  id: 1,
  openId: "admin-open-id",
  name: "Admin User",
  email: "admin@example.com",
  loginMethod: "oauth",
  role: "admin",
  lastSignedIn: new Date("2026-04-11T00:00:00Z"),
  createdAt: new Date("2026-04-10T00:00:00Z"),
  updatedAt: new Date("2026-04-11T00:00:00Z"),
};

const memberUser: User = {
  id: 2,
  openId: "member-open-id",
  name: "Member User",
  email: "member@example.com",
  loginMethod: "oauth",
  role: "member",
  lastSignedIn: new Date("2026-04-11T00:00:00Z"),
  createdAt: new Date("2026-04-10T00:00:00Z"),
  updatedAt: new Date("2026-04-11T00:00:00Z"),
};

const managerUser: User = {
  ...memberUser,
  id: 3,
  openId: "manager-open-id",
  name: "Manager User",
  email: "manager@example.com",
};

const outsiderUser: User = {
  ...memberUser,
  id: 4,
  openId: "outsider-open-id",
  name: "Outsider User",
  email: "outsider@example.com",
};

const sampleProject = {
  id: 101,
  name: "TaskFlow Redesign",
  description: "Sample project",
  status: "active" as const,
  dueDate: null,
  createdByUserId: 2,
  createdAt: new Date("2026-04-01T00:00:00Z"),
  updatedAt: new Date("2026-04-02T00:00:00Z"),
};

const managerMembership = {
  id: 201,
  projectId: 101,
  userId: 3,
  role: "manager" as const,
  joinedAt: new Date("2026-04-01T00:00:00Z"),
};

const memberMembership = {
  id: 202,
  projectId: 101,
  userId: 2,
  role: "member" as const,
  joinedAt: new Date("2026-04-01T00:00:00Z"),
};

const sampleTask = {
  id: 301,
  projectId: 101,
  title: "Build dashboard shell",
  description: "Sample task",
  status: "in_progress" as const,
  priority: "high" as const,
  dueDate: null,
  assigneeUserId: 2,
  createdByUserId: 3,
  createdAt: new Date("2026-04-01T00:00:00Z"),
  updatedAt: new Date("2026-04-02T00:00:00Z"),
};

const sampleComment = {
  id: 401,
  taskId: 301,
  authorUserId: 2,
  content: "Looks good.",
  createdAt: new Date("2026-04-02T00:00:00Z"),
};

describe("permissions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("recognises admin system users", () => {
    expect(isAdmin(adminUser)).toBe(true);
    expect(isAdmin(memberUser)).toBe(false);
  });

  it("allows admins to access a project without membership", async () => {
    dbMocks.getProjectById.mockResolvedValue(sampleProject);

    const access = await requireProjectAccess(adminUser, sampleProject.id);

    expect(access.project).toEqual(sampleProject);
    expect(access.membership).toBeNull();
    expect(access.membershipRole).toBeNull();
    expect(dbMocks.getProjectMembership).not.toHaveBeenCalled();
  });

  it("blocks users who are not project members", async () => {
    dbMocks.getProjectById.mockResolvedValue(sampleProject);
    dbMocks.getProjectMembership.mockResolvedValue(undefined);

    await expect(requireProjectAccess(outsiderUser, sampleProject.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "You do not have access to this project.",
    } satisfies Partial<TRPCError>);
  });

  it("allows managers to manage a project but not claim ownership-only actions", async () => {
    dbMocks.getProjectById.mockResolvedValue(sampleProject);
    dbMocks.getProjectMembership.mockResolvedValue(managerMembership);

    const managementAccess = await requireProjectManagement(managerUser, sampleProject.id);
    expect(managementAccess.membershipRole).toBe("manager");

    await expect(requireProjectOwnership(managerUser, sampleProject.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "Only project owners or admins can perform this action.",
    } satisfies Partial<TRPCError>);
  });

  it("allows the task assignee to manage the task", async () => {
    dbMocks.getTaskById.mockResolvedValue(sampleTask);
    dbMocks.getProjectById.mockResolvedValue(sampleProject);
    dbMocks.getProjectMembership.mockResolvedValue(memberMembership);

    const access = await requireTaskManagement(memberUser, sampleTask.id);

    expect(access.task).toEqual(sampleTask);
    expect(access.membershipRole).toBe("member");
  });

  it("prevents a plain member from deleting another member's comment", async () => {
    dbMocks.getCommentById.mockResolvedValue({ ...sampleComment, authorUserId: managerUser.id });
    dbMocks.getTaskById.mockResolvedValue({ ...sampleTask, assigneeUserId: managerUser.id, createdByUserId: managerUser.id });
    dbMocks.getProjectById.mockResolvedValue(sampleProject);
    dbMocks.getProjectMembership.mockResolvedValue(memberMembership);

    await expect(requireCommentDeletion(memberUser, sampleComment.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "You do not have permission to delete this comment.",
    } satisfies Partial<TRPCError>);
  });

  it("allows project managers to delete comments inside their project", async () => {
    dbMocks.getCommentById.mockResolvedValue(sampleComment);
    dbMocks.getTaskById.mockResolvedValue(sampleTask);
    dbMocks.getProjectById.mockResolvedValue(sampleProject);
    dbMocks.getProjectMembership.mockResolvedValue(managerMembership);

    const access = await requireCommentDeletion(managerUser, sampleComment.id);

    expect(access.comment).toEqual(sampleComment);
    expect(access.membershipRole).toBe("manager");
  });
});

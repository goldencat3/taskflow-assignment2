import { and, desc, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  comments,
  type InsertComment,
  type InsertProject,
  type InsertProjectMember,
  type InsertTask,
  type ProjectMemberRole,
  projectMembers,
  projects,
  tasks,
  type TaskPriority,
  type TaskStatus,
  type User,
  users,
} from "../drizzle/schema";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

type InsertResult = { insertId?: number } | Array<{ insertId?: number }>;

function readInsertId(result: InsertResult): number {
  if (Array.isArray(result) && typeof result[0]?.insertId === "number") {
    return result[0].insertId;
  }

  if (!Array.isArray(result) && typeof result.insertId === "number") {
    return result.insertId;
  }

  throw new Error("Insert succeeded but no insertId was returned.");
}

function normalizeText(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function compareNullableDates(a?: Date | null, b?: Date | null) {
  const left = a ? a.getTime() : Number.POSITIVE_INFINITY;
  const right = b ? b.getTime() : Number.POSITIVE_INFINITY;
  return left - right;
}

export type DirectoryUser = {
  id: number;
  name: string | null;
  email: string | null;
  role: User["role"];
};

export type ProjectMemberSummary = {
  id: number;
  userId: number;
  role: ProjectMemberRole;
  joinedAt: Date;
  name: string | null;
  email: string | null;
  systemRole: User["role"];
};

export type ProjectRecord = {
  id: number;
  name: string;
  description: string | null;
  status: typeof projects.$inferSelect.status;
  dueDate: Date | null;
  createdByUserId: number;
  createdAt: Date;
  updatedAt: Date;
  createdByName: string | null;
  memberRole: ProjectMemberRole | null;
  memberCount: number;
  taskCount: number;
  completedTaskCount: number;
  openTaskCount: number;
  members: ProjectMemberSummary[];
};

export type TaskFilters = {
  projectId?: number;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeUserId?: number;
  sortBy?: "dueDate" | "priority" | "updatedAt" | "createdAt";
  sortDirection?: "asc" | "desc";
};

export type TaskRecord = {
  id: number;
  projectId: number;
  projectName: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date | null;
  assigneeUserId: number | null;
  assigneeName: string | null;
  createdByUserId: number;
  createdByName: string | null;
  createdAt: Date;
  updatedAt: Date;
  commentCount: number;
};

export type CommentRecord = {
  id: number;
  taskId: number;
  authorUserId: number;
  authorName: string | null;
  authorEmail: string | null;
  content: string;
  createdAt: Date;
};

export type DashboardSummary = {
  totalProjects: number;
  totalTasks: number;
  tasksByStatus: Record<TaskStatus, number>;
  upcomingDueDates: Array<{
    type: "project" | "task";
    id: number;
    title: string;
    projectName: string | null;
    dueDate: Date;
  }>;
  recentActivity: Array<{
    type: "project" | "task" | "comment";
    title: string;
    description: string;
    createdAt: Date;
  }>;
};

export async function upsertUser(user: typeof users.$inferInsert): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  const values: typeof users.$inferInsert = {
    openId: user.openId,
    name: user.name ?? null,
    email: user.email ?? null,
    loginMethod: user.loginMethod ?? null,
    role: user.role ?? "member",
    lastSignedIn: user.lastSignedIn ?? new Date(),
  };

  await db.insert(users).values(values).onDuplicateKeyUpdate({
    set: {
      name: values.name,
      email: values.email,
      loginMethod: values.loginMethod,
      role: values.role,
      lastSignedIn: values.lastSignedIn,
    },
  });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function getUsersDirectory(): Promise<DirectoryUser[]> {
  const db = await getDb();
  if (!db) return [];

  const result = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users);

  return result.sort((a, b) => {
    const left = (a.name ?? a.email ?? "").toLowerCase();
    const right = (b.name ?? b.email ?? "").toLowerCase();
    return left.localeCompare(right);
  });
}

export async function getProjectById(projectId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  return result[0];
}

export async function getProjectMembership(projectId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db
    .select()
    .from(projectMembers)
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)))
    .limit(1);

  return result[0];
}

export async function getProjectMembers(projectId: number): Promise<ProjectMemberSummary[]> {
  const db = await getDb();
  if (!db) return [];

  const memberships = await db
    .select()
    .from(projectMembers)
    .where(eq(projectMembers.projectId, projectId));

  if (memberships.length === 0) return [];

  const memberUsers = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(inArray(users.id, memberships.map(membership => membership.userId)));

  const userMap = new Map(memberUsers.map(user => [user.id, user]));

  return memberships
    .map(membership => {
      const user = userMap.get(membership.userId);
      if (!user) return null;
      return {
        id: membership.id,
        userId: membership.userId,
        role: membership.role,
        joinedAt: membership.joinedAt,
        name: user.name,
        email: user.email,
        systemRole: user.role,
      } satisfies ProjectMemberSummary;
    })
    .filter((member): member is ProjectMemberSummary => Boolean(member))
    .sort((a, b) => (a.name ?? a.email ?? "").localeCompare(b.name ?? b.email ?? ""));
}

export async function getVisibleProjectIds(user: User): Promise<number[]> {
  const db = await getDb();
  if (!db) return [];

  if (user.role === "admin") {
    const result = await db.select({ id: projects.id }).from(projects);
    return result.map(project => project.id);
  }

  const memberships = await db
    .select({ projectId: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, user.id));

  return memberships.map(membership => membership.projectId);
}

export async function listProjectsForUser(user: User): Promise<ProjectRecord[]> {
  const db = await getDb();
  if (!db) return [];

  const visibleProjectIds = await getVisibleProjectIds(user);
  if (visibleProjectIds.length === 0) return [];

  const projectRows = await db
    .select()
    .from(projects)
    .where(inArray(projects.id, visibleProjectIds));

  const membershipRows = await db
    .select()
    .from(projectMembers)
    .where(inArray(projectMembers.projectId, visibleProjectIds));

  const taskRows = await db.select().from(tasks).where(inArray(tasks.projectId, visibleProjectIds));

  const relatedUserIds = Array.from(
    new Set([
      ...projectRows.map(project => project.createdByUserId),
      ...membershipRows.map(membership => membership.userId),
    ]),
  );

  const relatedUsers = relatedUserIds.length
    ? await db
        .select({ id: users.id, name: users.name, email: users.email, role: users.role })
        .from(users)
        .where(inArray(users.id, relatedUserIds))
    : [];

  const userMap = new Map(relatedUsers.map(relatedUser => [relatedUser.id, relatedUser]));

  const membershipsByProject = new Map<number, ProjectMemberSummary[]>();
  for (const membership of membershipRows) {
    const person = userMap.get(membership.userId);
    if (!person) continue;
    const current = membershipsByProject.get(membership.projectId) ?? [];
    current.push({
      id: membership.id,
      userId: membership.userId,
      role: membership.role,
      joinedAt: membership.joinedAt,
      name: person.name,
      email: person.email,
      systemRole: person.role,
    });
    membershipsByProject.set(membership.projectId, current);
  }

  const tasksByProject = new Map<number, typeof tasks.$inferSelect[]>();
  for (const task of taskRows) {
    const current = tasksByProject.get(task.projectId) ?? [];
    current.push(task);
    tasksByProject.set(task.projectId, current);
  }

  return projectRows
    .map(project => {
      const memberList = (membershipsByProject.get(project.id) ?? []).sort((a, b) =>
        (a.name ?? a.email ?? "").localeCompare(b.name ?? b.email ?? ""),
      );
      const projectTasks = tasksByProject.get(project.id) ?? [];
      const myMembership = memberList.find(member => member.userId === user.id) ?? null;
      const createdByName = userMap.get(project.createdByUserId)?.name ?? null;

      return {
        id: project.id,
        name: project.name,
        description: project.description,
        status: project.status,
        dueDate: project.dueDate,
        createdByUserId: project.createdByUserId,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        createdByName,
        memberRole: myMembership?.role ?? null,
        memberCount: memberList.length,
        taskCount: projectTasks.length,
        completedTaskCount: projectTasks.filter(task => task.status === "done").length,
        openTaskCount: projectTasks.filter(task => task.status !== "done").length,
        members: memberList,
      } satisfies ProjectRecord;
    })
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}

export async function createProject(
  userId: number,
  input: Pick<InsertProject, "name" | "description" | "status" | "dueDate">,
) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const insertResult = (await db.insert(projects).values({
    name: input.name.trim(),
    description: normalizeText(input.description),
    status: input.status,
    dueDate: input.dueDate ?? null,
    createdByUserId: userId,
  })) as InsertResult;

  const projectId = readInsertId(insertResult);

  await db.insert(projectMembers).values({
    projectId,
    userId,
    role: "owner",
  } satisfies InsertProjectMember);

  return getProjectById(projectId);
}

export async function updateProject(
  projectId: number,
  input: Partial<Pick<InsertProject, "name" | "description" | "status" | "dueDate">>,
) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const nextValues: Partial<InsertProject> = {};
  if (input.name !== undefined) nextValues.name = input.name.trim();
  if (input.description !== undefined) nextValues.description = normalizeText(input.description);
  if (input.status !== undefined) nextValues.status = input.status;
  if (input.dueDate !== undefined) nextValues.dueDate = input.dueDate ?? null;

  if (Object.keys(nextValues).length === 0) {
    return getProjectById(projectId);
  }

  await db.update(projects).set(nextValues).where(eq(projects.id, projectId));
  return getProjectById(projectId);
}

export async function deleteProject(projectId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.delete(projects).where(eq(projects.id, projectId));
}

export async function addOrUpdateProjectMember(
  input: Pick<InsertProjectMember, "projectId" | "userId" | "role">,
) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  await db.insert(projectMembers).values(input).onDuplicateKeyUpdate({
    set: {
      role: input.role,
    },
  });

  return getProjectMembership(input.projectId, input.userId);
}

export async function removeProjectMember(projectId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  await db
    .delete(projectMembers)
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)));
}

export async function getTaskById(taskId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  return result[0];
}

export async function listTasksForUser(user: User, filters: TaskFilters = {}): Promise<TaskRecord[]> {
  const db = await getDb();
  if (!db) return [];

  let visibleProjectIds = await getVisibleProjectIds(user);
  if (filters.projectId !== undefined) {
    visibleProjectIds = visibleProjectIds.filter(projectId => projectId === filters.projectId);
  }

  if (visibleProjectIds.length === 0) return [];

  let taskRows = await db.select().from(tasks).where(inArray(tasks.projectId, visibleProjectIds));

  if (filters.status) taskRows = taskRows.filter(task => task.status === filters.status);
  if (filters.priority) taskRows = taskRows.filter(task => task.priority === filters.priority);
  if (filters.assigneeUserId !== undefined) {
    taskRows = taskRows.filter(task => task.assigneeUserId === filters.assigneeUserId);
  }

  const projectRows = await db
    .select({ id: projects.id, name: projects.name })
    .from(projects)
    .where(inArray(projects.id, visibleProjectIds));

  const relatedUserIds = Array.from(
    new Set(
      taskRows.flatMap(task =>
        [task.assigneeUserId, task.createdByUserId].filter((value): value is number => value !== null),
      ),
    ),
  );

  const relatedUsers = relatedUserIds.length
    ? await db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(inArray(users.id, relatedUserIds))
    : [];

  const commentRows = taskRows.length
    ? await db
        .select({ id: comments.id, taskId: comments.taskId })
        .from(comments)
        .where(inArray(comments.taskId, taskRows.map(task => task.id)))
    : [];

  const projectMap = new Map(projectRows.map(project => [project.id, project.name]));
  const userMap = new Map(relatedUsers.map(relatedUser => [relatedUser.id, relatedUser]));
  const commentCountMap = new Map<number, number>();
  for (const comment of commentRows) {
    commentCountMap.set(comment.taskId, (commentCountMap.get(comment.taskId) ?? 0) + 1);
  }

  const enriched = taskRows.map(task => ({
    id: task.id,
    projectId: task.projectId,
    projectName: projectMap.get(task.projectId) ?? "Unknown project",
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    assigneeUserId: task.assigneeUserId,
    assigneeName: task.assigneeUserId ? userMap.get(task.assigneeUserId)?.name ?? null : null,
    createdByUserId: task.createdByUserId,
    createdByName: userMap.get(task.createdByUserId)?.name ?? null,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    commentCount: commentCountMap.get(task.id) ?? 0,
  })) satisfies TaskRecord[];

  const priorityWeight: Record<TaskPriority, number> = { low: 1, medium: 2, high: 3 };
  const sortBy = filters.sortBy ?? "updatedAt";
  const sortDirection = filters.sortDirection ?? "desc";

  enriched.sort((a, b) => {
    let result = 0;

    if (sortBy === "priority") {
      result = priorityWeight[a.priority] - priorityWeight[b.priority];
    } else if (sortBy === "dueDate") {
      result = compareNullableDates(a.dueDate, b.dueDate);
    } else if (sortBy === "createdAt") {
      result = a.createdAt.getTime() - b.createdAt.getTime();
    } else {
      result = a.updatedAt.getTime() - b.updatedAt.getTime();
    }

    if (result === 0) {
      result = a.title.localeCompare(b.title);
    }

    return sortDirection === "asc" ? result : -result;
  });

  return enriched;
}

export async function createTask(
  input: Pick<InsertTask, "projectId" | "title" | "description" | "status" | "priority" | "dueDate" | "assigneeUserId" | "createdByUserId">,
) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const insertResult = (await db.insert(tasks).values({
    projectId: input.projectId,
    title: input.title.trim(),
    description: normalizeText(input.description),
    status: input.status,
    priority: input.priority,
    dueDate: input.dueDate ?? null,
    assigneeUserId: input.assigneeUserId ?? null,
    createdByUserId: input.createdByUserId,
  })) as InsertResult;

  const taskId = readInsertId(insertResult);
  return getTaskById(taskId);
}

export async function updateTask(
  taskId: number,
  input: Partial<Pick<InsertTask, "title" | "description" | "status" | "priority" | "dueDate" | "assigneeUserId">>,
) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const nextValues: Partial<InsertTask> = {};
  if (input.title !== undefined) nextValues.title = input.title.trim();
  if (input.description !== undefined) nextValues.description = normalizeText(input.description);
  if (input.status !== undefined) nextValues.status = input.status;
  if (input.priority !== undefined) nextValues.priority = input.priority;
  if (input.dueDate !== undefined) nextValues.dueDate = input.dueDate ?? null;
  if (input.assigneeUserId !== undefined) nextValues.assigneeUserId = input.assigneeUserId ?? null;

  if (Object.keys(nextValues).length === 0) {
    return getTaskById(taskId);
  }

  await db.update(tasks).set(nextValues).where(eq(tasks.id, taskId));
  return getTaskById(taskId);
}

export async function deleteTask(taskId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.delete(tasks).where(eq(tasks.id, taskId));
}

export async function getCommentById(commentId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(comments).where(eq(comments.id, commentId)).limit(1);
  return result[0];
}

export async function listCommentsForTask(taskId: number): Promise<CommentRecord[]> {
  const db = await getDb();
  if (!db) return [];

  const commentRows = await db
    .select()
    .from(comments)
    .where(eq(comments.taskId, taskId))
    .orderBy(desc(comments.createdAt));

  if (commentRows.length === 0) return [];

  const authors = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(inArray(users.id, Array.from(new Set(commentRows.map(comment => comment.authorUserId)))));

  const authorMap = new Map(authors.map(author => [author.id, author]));

  return commentRows.map(comment => ({
    id: comment.id,
    taskId: comment.taskId,
    authorUserId: comment.authorUserId,
    authorName: authorMap.get(comment.authorUserId)?.name ?? null,
    authorEmail: authorMap.get(comment.authorUserId)?.email ?? null,
    content: comment.content,
    createdAt: comment.createdAt,
  }));
}

export async function createComment(input: Pick<InsertComment, "taskId" | "authorUserId" | "content">) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const insertResult = (await db.insert(comments).values({
    taskId: input.taskId,
    authorUserId: input.authorUserId,
    content: input.content.trim(),
  })) as InsertResult;

  return getCommentById(readInsertId(insertResult));
}

export async function deleteComment(commentId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.delete(comments).where(eq(comments.id, commentId));
}

export async function getDashboardSummary(user: User): Promise<DashboardSummary> {
  const visibleProjects = await listProjectsForUser(user);
  const visibleTasks = await listTasksForUser(user, {
    sortBy: "dueDate",
    sortDirection: "asc",
  });

  const now = Date.now();
  const upcomingCutoff = now + 1000 * 60 * 60 * 24 * 7;

  const upcomingDueDates = [
    ...visibleProjects
      .filter(project => project.dueDate && project.dueDate.getTime() >= now && project.dueDate.getTime() <= upcomingCutoff)
      .map(project => ({
        type: "project" as const,
        id: project.id,
        title: project.name,
        projectName: null,
        dueDate: project.dueDate as Date,
      })),
    ...visibleTasks
      .filter(task => task.dueDate && task.dueDate.getTime() >= now && task.dueDate.getTime() <= upcomingCutoff)
      .map(task => ({
        type: "task" as const,
        id: task.id,
        title: task.title,
        projectName: task.projectName,
        dueDate: task.dueDate as Date,
      })),
  ]
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    .slice(0, 8);

  const tasksByStatus: Record<TaskStatus, number> = {
    todo: 0,
    in_progress: 0,
    done: 0,
  };

  for (const task of visibleTasks) {
    tasksByStatus[task.status] += 1;
  }

  const recentActivity = [
    ...visibleProjects.map(project => ({
      type: "project" as const,
      title: project.name,
      description: `Project moved to ${project.status}`,
      createdAt: project.updatedAt,
    })),
    ...visibleTasks.map(task => ({
      type: "task" as const,
      title: task.title,
      description: `${task.projectName} · ${task.status}`,
      createdAt: task.updatedAt,
    })),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 10);

  return {
    totalProjects: visibleProjects.length,
    totalTasks: visibleTasks.length,
    tasksByStatus,
    upcomingDueDates,
    recentActivity,
  };
}

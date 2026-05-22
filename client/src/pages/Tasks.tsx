import { useAuth } from "@/_core/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import {
  CalendarClock,
  CheckCheck,
  ListFilter,
  MessageSquareText,
  PencilLine,
  Plus,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";

type TaskStatus = "todo" | "in_progress" | "done";
type TaskPriority = "low" | "medium" | "high";

type TaskFormState = {
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeUserId: string;
  dueDate: string;
};

type TaskFilterState = {
  projectId: string;
  status: string;
  priority: string;
  assigneeUserId: string;
  sortBy: "dueDate" | "priority" | "updatedAt" | "createdAt";
  sortDirection: "asc" | "desc";
};

const taskStatusOptions: TaskStatus[] = ["todo", "in_progress", "done"];
const taskPriorityOptions: TaskPriority[] = ["low", "medium", "high"];

function createTaskForm(): TaskFormState {
  return {
    projectId: "",
    title: "",
    description: "",
    status: "todo",
    priority: "medium",
    assigneeUserId: "unassigned",
    dueDate: "",
  };
}

function createFilterState(): TaskFilterState {
  return {
    projectId: "all",
    status: "all",
    priority: "all",
    assigneeUserId: "all",
    sortBy: "dueDate",
    sortDirection: "asc",
  };
}

function normalizeDueDate(value: string) {
  return value ? new Date(`${value}T00:00:00`) : null;
}

function toDateInputValue(date?: Date | null) {
  if (!date) return "";
  return new Date(date).toISOString().slice(0, 10);
}

function formatDateLabel(date?: Date | null) {
  if (!date) return "No due date";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

function priorityTone(priority: TaskPriority) {
  if (priority === "high") return "bg-rose-500/15 text-rose-300 border-rose-500/20";
  if (priority === "medium") return "bg-amber-500/15 text-amber-300 border-amber-500/20";
  return "bg-emerald-500/15 text-emerald-300 border-emerald-500/20";
}

function statusTone(status: TaskStatus) {
  if (status === "done") return "bg-emerald-500/15 text-emerald-300 border-emerald-500/20";
  if (status === "in_progress") return "bg-sky-500/15 text-sky-300 border-sky-500/20";
  return "bg-zinc-500/20 text-zinc-300 border-zinc-500/30";
}

export default function Tasks() {
  const utils = trpc.useUtils();
  const { user } = useAuth();
  const [createOpen, setCreateOpen] = useState(false);
  const [editTaskId, setEditTaskId] = useState<number | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<number | null>(null);
  const [taskForm, setTaskForm] = useState<TaskFormState>(createTaskForm());
  const [filters, setFilters] = useState<TaskFilterState>(createFilterState());
  const [commentDraft, setCommentDraft] = useState("");

  const projectsQuery = trpc.projects.list.useQuery();
  const directoryQuery = trpc.projects.directory.useQuery();

  const taskQueryInput = useMemo(
    () => ({
      projectId: filters.projectId !== "all" ? Number(filters.projectId) : undefined,
      status: filters.status !== "all" ? (filters.status as TaskStatus) : undefined,
      priority: filters.priority !== "all" ? (filters.priority as TaskPriority) : undefined,
      assigneeUserId: filters.assigneeUserId !== "all" ? Number(filters.assigneeUserId) : undefined,
      sortBy: filters.sortBy,
      sortDirection: filters.sortDirection,
    }),
    [filters],
  );

  const tasksQuery = trpc.tasks.list.useQuery(taskQueryInput);
  const commentsQuery = trpc.comments.list.useQuery(
    { taskId: detailTaskId ?? 0 },
    { enabled: Boolean(detailTaskId) },
  );

  const createTask = trpc.tasks.create.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.tasks.list.invalidate(),
        utils.projects.dashboard.invalidate(),
        utils.projects.list.invalidate(),
      ]);
      setCreateOpen(false);
      setTaskForm(createTaskForm());
    },
  });

  const updateTask = trpc.tasks.update.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.tasks.list.invalidate(),
        utils.projects.dashboard.invalidate(),
        utils.projects.list.invalidate(),
      ]);
      if (detailTaskId) {
        await utils.comments.list.invalidate({ taskId: detailTaskId });
      }
      setEditTaskId(null);
      setTaskForm(createTaskForm());
    },
  });

  const deleteTask = trpc.tasks.delete.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.tasks.list.invalidate(),
        utils.projects.dashboard.invalidate(),
        utils.projects.list.invalidate(),
      ]);
      setDetailTaskId(null);
      setEditTaskId(null);
    },
  });

  const createComment = trpc.comments.create.useMutation({
    onSuccess: async () => {
      if (detailTaskId) {
        await utils.comments.list.invalidate({ taskId: detailTaskId });
      }
      setCommentDraft("");
    },
  });

  const deleteComment = trpc.comments.delete.useMutation({
    onSuccess: async () => {
      if (detailTaskId) {
        await utils.comments.list.invalidate({ taskId: detailTaskId });
      }
    },
  });

  const projects = projectsQuery.data ?? [];
  const directory = directoryQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];

  const selectedTask = useMemo(
    () => tasks.find(task => task.id === detailTaskId) ?? null,
    [tasks, detailTaskId],
  );
  const selectedEditTask = useMemo(
    () => tasks.find(task => task.id === editTaskId) ?? null,
    [tasks, editTaskId],
  );

  const resetForm = () => setTaskForm(createTaskForm());

  const openEditDialog = (taskId: number) => {
    const task = tasks.find(item => item.id === taskId);
    if (!task) return;
    setTaskForm({
      projectId: String(task.projectId),
      title: task.title,
      description: task.description ?? "",
      status: task.status,
      priority: task.priority,
      assigneeUserId: task.assigneeUserId ? String(task.assigneeUserId) : "unassigned",
      dueDate: toDateInputValue(task.dueDate),
    });
    setEditTaskId(taskId);
  };

  const submitCreate = async () => {
    await createTask.mutateAsync({
      projectId: Number(taskForm.projectId),
      title: taskForm.title,
      description: taskForm.description || null,
      status: taskForm.status,
      priority: taskForm.priority,
      dueDate: normalizeDueDate(taskForm.dueDate),
      assigneeUserId: taskForm.assigneeUserId !== "unassigned" ? Number(taskForm.assigneeUserId) : null,
    });
  };

  const submitEdit = async () => {
    if (!editTaskId) return;
    await updateTask.mutateAsync({
      taskId: editTaskId,
      title: taskForm.title,
      description: taskForm.description || null,
      status: taskForm.status,
      priority: taskForm.priority,
      dueDate: normalizeDueDate(taskForm.dueDate),
      assigneeUserId: taskForm.assigneeUserId !== "unassigned" ? Number(taskForm.assigneeUserId) : null,
    });
  };

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[2rem] border border-border/60 bg-[linear-gradient(135deg,oklch(0.28_0.04_250),oklch(0.2_0.03_220)_50%,oklch(0.18_0.025_190))] p-6 shadow-2xl shadow-black/10 md:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <Badge className="w-fit rounded-full bg-white/10 px-3 py-1 text-xs uppercase tracking-[0.2em] text-white hover:bg-white/10">
              Execution board
            </Badge>
            <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">Filter the workload, then open the task thread that needs action.</h1>
            <p className="max-w-xl text-sm leading-6 text-slate-200/90 md:text-base">
              Track status, due dates, and owners across all projects while keeping task-level discussions one click away.
            </p>
          </div>
          <Dialog open={createOpen} onOpenChange={open => {
            setCreateOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button size="lg" className="rounded-2xl bg-white text-slate-950 hover:bg-slate-100">
                <Plus className="mr-2 h-4 w-4" />
                New task
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl border-border/70 sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create task</DialogTitle>
                <DialogDescription>Assign work to a project, choose its owner, and define the delivery expectation.</DialogDescription>
              </DialogHeader>
              <TaskForm form={taskForm} setForm={setTaskForm} projects={projects} directory={directory} />
              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={submitCreate}
                  disabled={createTask.isPending || taskForm.projectId === "" || taskForm.title.trim().length < 2}
                >
                  Create task
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </section>

      <Card className="rounded-3xl border-border/60 bg-card/85 shadow-lg shadow-black/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <ListFilter className="h-5 w-5 text-primary" />
            Task filters
          </CardTitle>
          <CardDescription>Use stable filters to inspect one slice of delivery work at a time.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
          <FilterSelect
            label="Project"
            value={filters.projectId}
            onChange={value => setFilters(current => ({ ...current, projectId: value }))}
            options={[{ value: "all", label: "All projects" }, ...projects.map(project => ({ value: String(project.id), label: project.name }))]}
          />
          <FilterSelect
            label="Status"
            value={filters.status}
            onChange={value => setFilters(current => ({ ...current, status: value }))}
            options={[{ value: "all", label: "All statuses" }, ...taskStatusOptions.map(status => ({ value: status, label: status }))]}
          />
          <FilterSelect
            label="Priority"
            value={filters.priority}
            onChange={value => setFilters(current => ({ ...current, priority: value }))}
            options={[{ value: "all", label: "All priorities" }, ...taskPriorityOptions.map(priority => ({ value: priority, label: priority }))]}
          />
          <FilterSelect
            label="Assignee"
            value={filters.assigneeUserId}
            onChange={value => setFilters(current => ({ ...current, assigneeUserId: value }))}
            options={[{ value: "all", label: "Anyone" }, ...directory.map(person => ({ value: String(person.id), label: person.name || person.email || `User #${person.id}` }))]}
          />
          <FilterSelect
            label="Sort by"
            value={filters.sortBy}
            onChange={value => setFilters(current => ({ ...current, sortBy: value as TaskFilterState["sortBy"] }))}
            options={[
              { value: "dueDate", label: "Due date" },
              { value: "priority", label: "Priority" },
              { value: "updatedAt", label: "Updated time" },
              { value: "createdAt", label: "Created time" },
            ]}
          />
          <FilterSelect
            label="Direction"
            value={filters.sortDirection}
            onChange={value => setFilters(current => ({ ...current, sortDirection: value as TaskFilterState["sortDirection"] }))}
            options={[
              { value: "asc", label: "Ascending" },
              { value: "desc", label: "Descending" },
            ]}
          />
        </CardContent>
      </Card>

      <section className="grid gap-4 md:grid-cols-3">
        <StatCard label="Visible tasks" value={String(tasks.length)} description="Tasks matching the current filters" icon={CheckCheck} />
        <StatCard label="Due-dated tasks" value={String(tasks.filter(task => task.dueDate).length)} description="Tasks currently carrying a due date" icon={CalendarClock} />
        <StatCard label="Comment-ready work" value={String(tasks.filter(task => task.commentCount > 0).length)} description="Tasks already containing discussion history" icon={MessageSquareText} />
      </section>

      {tasksQuery.isLoading ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="rounded-3xl border-border/60 bg-card/80">
              <CardContent className="space-y-4 p-6">
                <div className="h-5 w-48 animate-pulse rounded-full bg-muted" />
                <div className="h-4 w-full animate-pulse rounded-full bg-muted/70" />
                <div className="h-24 animate-pulse rounded-2xl bg-muted/60" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <Card className="rounded-3xl border-dashed border-border/60 bg-card/70">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <ListFilter className="h-10 w-10 text-muted-foreground" />
            <div className="space-y-2">
              <h2 className="text-xl font-semibold">No tasks match the current view</h2>
              <p className="max-w-md text-sm leading-6 text-muted-foreground">
                Adjust the filters or create a new task to populate the execution board for your workspace.
              </p>
            </div>
            <Button onClick={() => setCreateOpen(true)} className="rounded-2xl">
              <Plus className="mr-2 h-4 w-4" />
              Create task
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {tasks.map(task => (
            <Card key={task.id} className="rounded-3xl border-border/60 bg-card/85 shadow-lg shadow-black/5">
              <CardHeader className="border-b border-border/50">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-2xl">{task.title}</CardTitle>
                      <Badge className={`rounded-full border capitalize ${statusTone(task.status)}`} variant="outline">
                        {task.status.replace("_", " ")}
                      </Badge>
                      <Badge className={`rounded-full border capitalize ${priorityTone(task.priority)}`} variant="outline">
                        {task.priority}
                      </Badge>
                    </div>
                    <CardDescription className="max-w-2xl text-sm leading-6 text-muted-foreground">
                      {task.description || "No task description has been added yet."}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" className="rounded-2xl" onClick={() => openEditDialog(task.id)}>
                      <PencilLine className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                    <Button variant="outline" className="rounded-2xl" onClick={() => setDetailTaskId(task.id)}>
                      <MessageSquareText className="mr-2 h-4 w-4" />
                      Discussion
                    </Button>
                    <Button
                      variant="outline"
                      className="rounded-2xl text-destructive hover:text-destructive"
                      onClick={() => deleteTask.mutate({ taskId: task.id })}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 p-6 md:grid-cols-2 xl:grid-cols-4">
                <MetaTile label="Project" value={task.projectName} />
                <MetaTile label="Assignee" value={task.assigneeName || "Unassigned"} />
                <MetaTile label="Due" value={formatDateLabel(task.dueDate)} />
                <MetaTile label="Comments" value={String(task.commentCount)} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={editTaskId !== null}
        onOpenChange={open => {
          if (!open) {
            setEditTaskId(null);
            resetForm();
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl border-border/70 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit task</DialogTitle>
            <DialogDescription>Adjust status, ownership, and delivery details without leaving the board.</DialogDescription>
          </DialogHeader>
          {selectedEditTask ? <TaskForm form={taskForm} setForm={setTaskForm} projects={projects} directory={directory} projectLocked /> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTaskId(null)}>
              Cancel
            </Button>
            <Button onClick={submitEdit} disabled={updateTask.isPending || taskForm.title.trim().length < 2}>
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailTaskId !== null} onOpenChange={open => !open && setDetailTaskId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl border-border/70 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{selectedTask?.title || "Task discussion"}</DialogTitle>
            <DialogDescription>
              Review the task context, then add or remove comments directly from the discussion thread.
            </DialogDescription>
          </DialogHeader>
          {selectedTask ? (
            <div className="space-y-6">
              <div className="grid gap-3 rounded-2xl border border-border/60 bg-background/60 p-4 md:grid-cols-4">
                <MetaTile label="Project" value={selectedTask.projectName} />
                <MetaTile label="Status" value={selectedTask.status.replace("_", " ")} />
                <MetaTile label="Priority" value={selectedTask.priority} />
                <MetaTile label="Due" value={formatDateLabel(selectedTask.dueDate)} />
              </div>

              <div className="space-y-3">
                <Label htmlFor="new-comment">Add comment</Label>
                <Textarea
                  id="new-comment"
                  value={commentDraft}
                  onChange={event => setCommentDraft(event.target.value)}
                  rows={4}
                  placeholder="Share a decision, blocker, or next action for this task."
                  className="rounded-2xl"
                />
                <div className="flex justify-end">
                  <Button
                    className="rounded-2xl"
                    disabled={createComment.isPending || commentDraft.trim().length < 1 || !detailTaskId}
                    onClick={() => detailTaskId && createComment.mutate({ taskId: detailTaskId, content: commentDraft.trim() })}
                  >
                    Post comment
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                {commentsQuery.isLoading ? (
                  Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="h-24 animate-pulse rounded-2xl bg-muted/60" />
                  ))
                ) : commentsQuery.data && commentsQuery.data.length > 0 ? (
                  commentsQuery.data.map(comment => (
                    <div key={comment.id} className="rounded-2xl border border-border/60 bg-card/80 p-4">
                      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                        <div>
                          <p className="font-medium text-foreground">{comment.authorName || comment.authorEmail || `User #${comment.authorUserId}`}</p>
                          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            {new Date(comment.createdAt).toLocaleString()}
                          </p>
                        </div>
                        {comment.authorUserId === user?.id || user?.role === "admin" ? (
                          <Button
                            variant="outline"
                            className="rounded-2xl text-destructive hover:text-destructive"
                            onClick={() => deleteComment.mutate({ commentId: comment.id })}
                          >
                            Remove comment
                          </Button>
                        ) : null}
                      </div>
                      <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{comment.content}</p>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-border/60 bg-card/70 p-8 text-center">
                    <p className="text-sm text-muted-foreground">No discussion has been recorded for this task yet.</p>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {tasksQuery.error ? (
        <Card className="rounded-3xl border-destructive/30 bg-destructive/10">
          <CardContent className="py-6 text-sm text-destructive">{tasksQuery.error.message}</CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function TaskForm({
  form,
  setForm,
  projects,
  directory,
  projectLocked = false,
}: {
  form: TaskFormState;
  setForm: React.Dispatch<React.SetStateAction<TaskFormState>>;
  projects: Array<{ id: number; name: string }>;
  directory: Array<{ id: number; name: string | null; email: string | null }>;
  projectLocked?: boolean;
}) {
  return (
    <div className="grid gap-5 py-2">
      <div className="grid gap-2">
        <Label htmlFor="task-project">Project</Label>
        <Select
          disabled={projectLocked}
          value={form.projectId || undefined}
          onValueChange={value => setForm(current => ({ ...current, projectId: value }))}
        >
          <SelectTrigger id="task-project" className="rounded-2xl">
            <SelectValue placeholder="Choose a project" />
          </SelectTrigger>
          <SelectContent>
            {projects.map(project => (
              <SelectItem key={project.id} value={String(project.id)}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="task-title">Task title</Label>
        <Input
          id="task-title"
          value={form.title}
          onChange={event => setForm(current => ({ ...current, title: event.target.value }))}
          placeholder="Prepare release checklist"
          className="rounded-2xl"
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="task-description">Description</Label>
        <Textarea
          id="task-description"
          value={form.description}
          onChange={event => setForm(current => ({ ...current, description: event.target.value }))}
          rows={5}
          placeholder="Summarize the work, blockers, and expected outcome."
          className="rounded-2xl"
        />
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <div className="grid gap-2">
          <Label htmlFor="task-status">Status</Label>
          <Select value={form.status} onValueChange={value => setForm(current => ({ ...current, status: value as TaskStatus }))}>
            <SelectTrigger id="task-status" className="rounded-2xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {taskStatusOptions.map(status => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="task-priority">Priority</Label>
          <Select value={form.priority} onValueChange={value => setForm(current => ({ ...current, priority: value as TaskPriority }))}>
            <SelectTrigger id="task-priority" className="rounded-2xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {taskPriorityOptions.map(priority => (
                <SelectItem key={priority} value={priority}>
                  {priority}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="task-assignee">Assignee</Label>
          <Select value={form.assigneeUserId} onValueChange={value => setForm(current => ({ ...current, assigneeUserId: value }))}>
            <SelectTrigger id="task-assignee" className="rounded-2xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {directory.map(person => (
                <SelectItem key={person.id} value={String(person.id)}>
                  {person.name || person.email || `User #${person.id}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="task-due-date">Due date</Label>
          <Input
            id="task-due-date"
            type="date"
            value={form.dueDate}
            onChange={event => setForm(current => ({ ...current, dueDate: event.target.value }))}
            className="rounded-2xl"
          />
        </div>
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="rounded-2xl">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(option => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card className="rounded-3xl border-border/60 bg-card/80 shadow-lg shadow-black/5">
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{label}</p>
          <p className="text-3xl font-semibold tracking-tight">{value}</p>
          <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-background/80 p-3 text-primary">
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );
}

function MetaTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-background/60 p-4">
      <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

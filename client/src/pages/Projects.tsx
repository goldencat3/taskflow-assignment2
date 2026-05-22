import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import {
  CalendarDays,
  FolderKanban,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";

type ProjectStatus = "planning" | "active" | "completed" | "archived";
type ProjectRole = "owner" | "manager" | "member";

type ProjectFormState = {
  name: string;
  description: string;
  status: ProjectStatus;
  dueDate: string;
};

const projectStatusOptions: ProjectStatus[] = ["planning", "active", "completed", "archived"];
const projectRoleOptions: ProjectRole[] = ["owner", "manager", "member"];

function formatDateLabel(date?: Date | null) {
  if (!date) return "No due date";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

function toDateInputValue(date?: Date | null) {
  if (!date) return "";
  return new Date(date).toISOString().slice(0, 10);
}

function normalizeDueDate(value: string) {
  return value ? new Date(`${value}T00:00:00`) : null;
}

function createInitialForm(): ProjectFormState {
  return {
    name: "",
    description: "",
    status: "planning",
    dueDate: "",
  };
}

function projectStatusTone(status: ProjectStatus) {
  if (status === "active") return "bg-emerald-500/15 text-emerald-300 border-emerald-500/20";
  if (status === "completed") return "bg-sky-500/15 text-sky-300 border-sky-500/20";
  if (status === "archived") return "bg-zinc-500/15 text-zinc-300 border-zinc-500/20";
  return "bg-amber-500/15 text-amber-300 border-amber-500/20";
}

export default function Projects() {
  const utils = trpc.useUtils();
  const { user } = useAuth();
  const [createOpen, setCreateOpen] = useState(false);
  const [editProjectId, setEditProjectId] = useState<number | null>(null);
  const [memberProjectId, setMemberProjectId] = useState<number | null>(null);
  const [projectForm, setProjectForm] = useState<ProjectFormState>(createInitialForm());
  const [memberDrafts, setMemberDrafts] = useState<Record<number, { userId: string; role: ProjectRole }>>({});

  const projectsQuery = trpc.projects.list.useQuery();
  const directoryQuery = trpc.projects.directory.useQuery();

  const createProject = trpc.projects.create.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.projects.list.invalidate(),
        utils.projects.dashboard.invalidate(),
      ]);
      setCreateOpen(false);
      setProjectForm(createInitialForm());
    },
  });

  const updateProject = trpc.projects.update.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.projects.list.invalidate(),
        utils.projects.dashboard.invalidate(),
        utils.tasks.list.invalidate(),
      ]);
      setEditProjectId(null);
      setProjectForm(createInitialForm());
    },
  });

  const deleteProject = trpc.projects.delete.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.projects.list.invalidate(),
        utils.projects.dashboard.invalidate(),
        utils.tasks.list.invalidate(),
      ]);
      setMemberProjectId(null);
      setEditProjectId(null);
    },
  });

  const addMember = trpc.projects.addMember.useMutation({
    onSuccess: async () => {
      await utils.projects.list.invalidate();
    },
  });

  const updateMemberRole = trpc.projects.updateMemberRole.useMutation({
    onSuccess: async () => {
      await utils.projects.list.invalidate();
    },
  });

  const removeMember = trpc.projects.removeMember.useMutation({
    onSuccess: async () => {
      await utils.projects.list.invalidate();
    },
  });

  const projects = projectsQuery.data ?? [];
  const directory = directoryQuery.data ?? [];

  const selectedEditProject = useMemo(
    () => projects.find(project => project.id === editProjectId) ?? null,
    [projects, editProjectId],
  );
  const selectedMemberProject = useMemo(
    () => projects.find(project => project.id === memberProjectId) ?? null,
    [projects, memberProjectId],
  );

  const projectMemberOptions = useMemo(() => {
    if (!selectedMemberProject) return [];
    const currentMemberIds = new Set(selectedMemberProject.members.map(member => member.userId));
    return directory.filter(person => !currentMemberIds.has(person.id));
  }, [directory, selectedMemberProject]);

  const openEditDialog = (projectId: number) => {
    const project = projects.find(item => item.id === projectId);
    if (!project) return;
    setProjectForm({
      name: project.name,
      description: project.description ?? "",
      status: project.status,
      dueDate: toDateInputValue(project.dueDate),
    });
    setEditProjectId(projectId);
  };

  const submitCreate = async () => {
    await createProject.mutateAsync({
      name: projectForm.name,
      description: projectForm.description || null,
      status: projectForm.status,
      dueDate: normalizeDueDate(projectForm.dueDate),
    });
  };

  const submitEdit = async () => {
    if (!editProjectId) return;
    await updateProject.mutateAsync({
      projectId: editProjectId,
      name: projectForm.name,
      description: projectForm.description || null,
      status: projectForm.status,
      dueDate: normalizeDueDate(projectForm.dueDate),
    });
  };

  const handleAddMember = async (projectId: number) => {
    const draft = memberDrafts[projectId];
    if (!draft?.userId) return;
    await addMember.mutateAsync({
      projectId,
      userId: Number(draft.userId),
      role: draft.role,
    });
    setMemberDrafts(current => ({
      ...current,
      [projectId]: { userId: "", role: "member" },
    }));
  };

  const anyBusy =
    createProject.isPending ||
    updateProject.isPending ||
    deleteProject.isPending ||
    addMember.isPending ||
    updateMemberRole.isPending ||
    removeMember.isPending;

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[2rem] border border-border/60 bg-[linear-gradient(135deg,oklch(0.26_0.03_255),oklch(0.18_0.02_260)_55%,oklch(0.2_0.03_210))] p-6 shadow-2xl shadow-black/10 md:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <Badge className="w-fit rounded-full bg-white/10 px-3 py-1 text-xs uppercase tracking-[0.2em] text-white hover:bg-white/10">
              Projects workspace
            </Badge>
            <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">Keep every project readable, assigned, and moving.</h1>
            <p className="max-w-xl text-sm leading-6 text-slate-200/90 md:text-base">
              Build delivery plans, manage team membership, and track project health without losing sight of task volume or ownership.
            </p>
          </div>
          <Dialog open={createOpen} onOpenChange={open => {
            setCreateOpen(open);
            if (!open) setProjectForm(createInitialForm());
          }}>
            <DialogTrigger asChild>
              <Button size="lg" className="rounded-2xl bg-white text-slate-950 hover:bg-slate-100">
                <Plus className="mr-2 h-4 w-4" />
                New project
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-3xl border-border/70 sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create project</DialogTitle>
                <DialogDescription>Capture the project status, scope, and a due date for the team.</DialogDescription>
              </DialogHeader>
              <ProjectForm form={projectForm} setForm={setProjectForm} />
              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={submitCreate} disabled={createProject.isPending || projectForm.name.trim().length < 2}>
                  Create project
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <SummaryCard icon={FolderKanban} label="Visible projects" value={String(projects.length)} description="Projects available to your account" />
        <SummaryCard icon={Users} label="Team members" value={String(new Set(projects.flatMap(project => project.members.map(member => member.userId))).size)} description="Unique collaborators across visible projects" />
        <SummaryCard icon={CalendarDays} label="Due soon" value={String(projects.filter(project => project.dueDate).length)} description="Projects currently carrying a due date" />
      </section>

      {projectsQuery.isLoading ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="rounded-3xl border-border/60 bg-card/80">
              <CardHeader className="space-y-4">
                <div className="h-5 w-40 animate-pulse rounded-full bg-muted" />
                <div className="h-4 w-60 animate-pulse rounded-full bg-muted/70" />
              </CardHeader>
              <CardContent>
                <div className="h-40 animate-pulse rounded-2xl bg-muted/60" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <Card className="rounded-3xl border-dashed border-border/60 bg-card/70">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <FolderKanban className="h-10 w-10 text-muted-foreground" />
            <div className="space-y-2">
              <h2 className="text-xl font-semibold">No projects yet</h2>
              <p className="max-w-md text-sm leading-6 text-muted-foreground">
                Create the first project to start assigning owners, planning work, and connecting tasks to a delivery timeline.
              </p>
            </div>
            <Button onClick={() => setCreateOpen(true)} className="rounded-2xl">
              <Plus className="mr-2 h-4 w-4" />
              Create your first project
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {projects.map(project => (
            <Card key={project.id} className="rounded-3xl border-border/60 bg-card/85 shadow-lg shadow-black/5">
              <CardHeader className="gap-4 border-b border-border/50">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-2xl">{project.name}</CardTitle>
                      <Badge className={`rounded-full border ${projectStatusTone(project.status)}`} variant="outline">
                        {project.status}
                      </Badge>
                      {project.memberRole ? (
                        <Badge variant="secondary" className="rounded-full capitalize">
                          Your role: {project.memberRole}
                        </Badge>
                      ) : null}
                    </div>
                    <CardDescription className="max-w-2xl text-sm leading-6 text-muted-foreground">
                      {project.description || "No project description has been added yet."}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" className="rounded-2xl" onClick={() => openEditDialog(project.id)}>
                      Edit project
                    </Button>
                    <Button variant="outline" className="rounded-2xl" onClick={() => setMemberProjectId(project.id)}>
                      <UserPlus className="mr-2 h-4 w-4" />
                      Manage members
                    </Button>
                    <Button
                      variant="outline"
                      className="rounded-2xl text-destructive hover:text-destructive"
                      onClick={() => deleteProject.mutate({ projectId: project.id })}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6 p-6">
                <div className="grid gap-3 sm:grid-cols-3">
                  <MetricTile label="Members" value={String(project.memberCount)} />
                  <MetricTile label="Open tasks" value={String(project.openTaskCount)} />
                  <MetricTile label="Completed" value={String(project.completedTaskCount)} />
                </div>

                <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
                  <div className="space-y-3">
                    <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">Project brief</p>
                    <div className="rounded-2xl border border-border/60 bg-background/60 p-4 text-sm leading-6 text-muted-foreground">
                      <p>
                        Created by <span className="font-medium text-foreground">{project.createdByName || "Unknown"}</span>
                        {" · "}
                        Due <span className="font-medium text-foreground">{formatDateLabel(project.dueDate)}</span>
                      </p>
                      <p className="mt-3">
                        {project.taskCount > 0
                          ? `${project.completedTaskCount} of ${project.taskCount} tasks are completed, while ${project.openTaskCount} remain active.`
                          : "No tasks have been attached to this project yet."}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">Members</p>
                    <div className="space-y-3 rounded-2xl border border-border/60 bg-background/60 p-4">
                      {project.members.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No members assigned yet.</p>
                      ) : (
                        project.members.map(member => (
                          <div key={member.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border/50 bg-card/80 px-3 py-2.5">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-9 w-9 border border-border/60">
                                <AvatarFallback>{(member.name ?? member.email ?? "U").charAt(0).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="text-sm font-medium text-foreground">{member.name || member.email || `User #${member.userId}`}</p>
                                <p className="text-xs text-muted-foreground">{member.email || "No email available"}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary" className="rounded-full capitalize">{member.role}</Badge>
                              {member.systemRole === "admin" ? (
                                <Badge variant="outline" className="rounded-full border-primary/30 text-primary">
                                  <Shield className="mr-1 h-3 w-3" /> admin
                                </Badge>
                              ) : null}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={editProjectId !== null}
        onOpenChange={open => {
          if (!open) {
            setEditProjectId(null);
            setProjectForm(createInitialForm());
          }
        }}
      >
        <DialogContent className="rounded-3xl border-border/70 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit project</DialogTitle>
            <DialogDescription>Update status, scope, and due date without leaving the workspace.</DialogDescription>
          </DialogHeader>
          {selectedEditProject ? <ProjectForm form={projectForm} setForm={setProjectForm} /> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditProjectId(null)}>
              Cancel
            </Button>
            <Button onClick={submitEdit} disabled={updateProject.isPending || projectForm.name.trim().length < 2}>
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={memberProjectId !== null} onOpenChange={open => !open && setMemberProjectId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl border-border/70 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Manage project members</DialogTitle>
            <DialogDescription>
              {selectedMemberProject ? `Adjust access for ${selectedMemberProject.name}.` : "Update the collaboration roster."}
            </DialogDescription>
          </DialogHeader>

          {selectedMemberProject ? (
            <div className="space-y-6">
              <div className="rounded-2xl border border-border/60 bg-background/60 p-4">
                <div className="grid gap-4 md:grid-cols-[1fr_180px_auto]">
                  <div className="space-y-2">
                    <Label htmlFor="member-user">Team member</Label>
                    <Select
                      value={memberDrafts[selectedMemberProject.id]?.userId ?? ""}
                      onValueChange={value =>
                        setMemberDrafts(current => ({
                          ...current,
                          [selectedMemberProject.id]: {
                            userId: value,
                            role: current[selectedMemberProject.id]?.role ?? "member",
                          },
                        }))
                      }
                    >
                      <SelectTrigger id="member-user" className="rounded-2xl">
                        <SelectValue placeholder="Choose a user" />
                      </SelectTrigger>
                      <SelectContent>
                        {projectMemberOptions.length === 0 ? (
                          <SelectItem value="no-available-users" disabled>
                            No available users
                          </SelectItem>
                        ) : (
                          projectMemberOptions.map(person => (
                            <SelectItem key={person.id} value={String(person.id)}>
                              {person.name || person.email || `User #${person.id}`}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="member-role">Role</Label>
                    <Select
                      value={memberDrafts[selectedMemberProject.id]?.role ?? "member"}
                      onValueChange={value =>
                        setMemberDrafts(current => ({
                          ...current,
                          [selectedMemberProject.id]: {
                            userId: current[selectedMemberProject.id]?.userId ?? "",
                            role: value as ProjectRole,
                          },
                        }))
                      }
                    >
                      <SelectTrigger id="member-role" className="rounded-2xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {projectRoleOptions.map(role => (
                          <SelectItem key={role} value={role}>
                            {role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button
                      className="w-full rounded-2xl"
                      disabled={!memberDrafts[selectedMemberProject.id]?.userId || addMember.isPending}
                      onClick={() => handleAddMember(selectedMemberProject.id)}
                    >
                      Add member
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {selectedMemberProject.members.map(member => (
                  <div key={member.id} className="grid gap-4 rounded-2xl border border-border/60 bg-card/80 p-4 md:grid-cols-[1.4fr_180px_auto] md:items-center">
                    <div>
                      <p className="font-medium text-foreground">{member.name || member.email || `User #${member.userId}`}</p>
                      <p className="text-sm text-muted-foreground">
                        {member.email || "No email available"}
                        {member.userId === user?.id ? " · you" : ""}
                      </p>
                    </div>
                    <Select
                      value={member.role}
                      onValueChange={value =>
                        updateMemberRole.mutate({
                          projectId: selectedMemberProject.id,
                          userId: member.userId,
                          role: value as ProjectRole,
                        })
                      }
                    >
                      <SelectTrigger className="rounded-2xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {projectRoleOptions.map(role => (
                          <SelectItem key={role} value={role}>
                            {role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      className="rounded-2xl text-destructive hover:text-destructive"
                      onClick={() =>
                        removeMember.mutate({
                          projectId: selectedMemberProject.id,
                          userId: member.userId,
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {projectsQuery.error ? (
        <Card className="rounded-3xl border-destructive/30 bg-destructive/10">
          <CardContent className="py-6 text-sm text-destructive">
            {projectsQuery.error.message}
          </CardContent>
        </Card>
      ) : null}

      {anyBusy ? <p className="text-sm text-muted-foreground">Saving changes to the workspace.</p> : null}
    </div>
  );
}

function ProjectForm({
  form,
  setForm,
}: {
  form: ProjectFormState;
  setForm: React.Dispatch<React.SetStateAction<ProjectFormState>>;
}) {
  return (
    <div className="grid gap-5 py-2">
      <div className="grid gap-2">
        <Label htmlFor="project-name">Project name</Label>
        <Input
          id="project-name"
          value={form.name}
          onChange={event => setForm(current => ({ ...current, name: event.target.value }))}
          placeholder="Website redesign"
          className="rounded-2xl"
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="project-description">Description</Label>
        <Textarea
          id="project-description"
          value={form.description}
          onChange={event => setForm(current => ({ ...current, description: event.target.value }))}
          rows={5}
          placeholder="Summarize the scope, stakeholders, and delivery expectations."
          className="rounded-2xl"
        />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="project-status">Status</Label>
          <Select value={form.status} onValueChange={value => setForm(current => ({ ...current, status: value as ProjectStatus }))}>
            <SelectTrigger id="project-status" className="rounded-2xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {projectStatusOptions.map(status => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="project-due-date">Due date</Label>
          <Input
            id="project-due-date"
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

function SummaryCard({
  icon: Icon,
  label,
  value,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  description: string;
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

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-background/60 p-4">
      <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
    </div>
  );
}

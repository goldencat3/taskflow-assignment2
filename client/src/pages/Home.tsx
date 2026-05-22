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
import { trpc } from "@/lib/trpc";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  CircleDashed,
  ListTodo,
  MessageSquareMore,
} from "lucide-react";
import { useMemo } from "react";
import { useLocation } from "wouter";

function formatDateLabel(date?: Date | null) {
  if (!date) return "No due date";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

export default function Home() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const dashboardQuery = trpc.projects.dashboard.useQuery();
  const projectsQuery = trpc.projects.list.useQuery();
  const tasksQuery = trpc.tasks.list.useQuery(
    useMemo(
      () => ({
        sortBy: "dueDate" as const,
        sortDirection: "asc" as const,
      }),
      [],
    ),
  );

  const dashboard = dashboardQuery.data;
  const projects = projectsQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const activeProjects = projects.filter(project => project.status === "active").slice(0, 3);
  const inProgressTasks = tasks.filter(task => task.status === "in_progress").slice(0, 4);

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[2rem] border border-border/60 bg-[linear-gradient(135deg,oklch(0.3_0.04_255),oklch(0.18_0.02_260)_45%,oklch(0.22_0.03_200))] p-6 shadow-2xl shadow-black/10 md:p-8">
        <div className="grid gap-8 xl:grid-cols-[1.4fr_0.9fr] xl:items-end">
          <div className="space-y-4">
            <Badge className="w-fit rounded-full bg-white/10 px-3 py-1 text-xs uppercase tracking-[0.2em] text-white hover:bg-white/10">
              Delivery overview
            </Badge>
            <div className="space-y-3">
              <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-white md:text-5xl">
                Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""}. Your projects, tasks, and activity are in one place.
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-slate-200/90 md:text-base">
                Review current workload, deadlines due this week, and recent collaboration history before moving into execution.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button className="rounded-2xl bg-white text-slate-950 hover:bg-slate-100" onClick={() => setLocation("/projects")}>
                Open projects
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <Button variant="outline" className="rounded-2xl border-white/20 bg-white/5 text-white hover:bg-white/10" onClick={() => setLocation("/tasks")}>
                Review tasks
              </Button>
            </div>
          </div>

          <Card className="rounded-[1.75rem] border-white/10 bg-white/6 text-white shadow-none backdrop-blur">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">Workspace posture</CardTitle>
              <CardDescription className="text-slate-200/75">A quick operational pulse from the live backend summary.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <HeroStat label="Visible projects" value={String(dashboard?.totalProjects ?? 0)} />
              <HeroStat label="Visible tasks" value={String(dashboard?.totalTasks ?? 0)} />
              <HeroStat label="In progress" value={String(dashboard?.tasksByStatus.in_progress ?? 0)} />
              <HeroStat label="Done" value={String(dashboard?.tasksByStatus.done ?? 0)} />
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <OverviewCard label="Projects" value={String(dashboard?.totalProjects ?? 0)} description="Project spaces currently visible in your workspace" icon={BriefcaseBusiness} />
        <OverviewCard label="Tasks" value={String(dashboard?.totalTasks ?? 0)} description="Tracked tasks across planning, progress, and completion" icon={ListTodo} />
        <OverviewCard label="To do" value={String(dashboard?.tasksByStatus.todo ?? 0)} description="Tasks waiting to be started or assigned" icon={CircleDashed} />
        <OverviewCard label="Recent activity" value={String(dashboard?.recentActivity.length ?? 0)} description="Project, task, and comment updates captured recently" icon={MessageSquareMore} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.05fr_1.05fr_0.9fr]">
        <Card className="rounded-3xl border-border/60 bg-card/85 shadow-lg shadow-black/5">
          <CardHeader>
            <CardTitle className="text-xl">Upcoming due dates</CardTitle>
            <CardDescription>Items due within the next week according to the backend summary.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {dashboardQuery.isLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-20 animate-pulse rounded-2xl bg-muted/60" />
              ))
            ) : dashboard?.upcomingDueDates.length ? (
              dashboard.upcomingDueDates.map(item => (
                <div key={`${item.type}-${item.id}`} className="rounded-2xl border border-border/60 bg-background/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">{item.title}</p>
                      <p className="text-sm text-muted-foreground">{item.projectName || (item.type === "project" ? "Project milestone" : "Standalone task")}</p>
                    </div>
                    <Badge variant="outline" className="rounded-full capitalize">
                      {item.type}
                    </Badge>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">Due {formatDateLabel(item.dueDate)}</p>
                </div>
              ))
            ) : (
              <EmptyState message="Nothing is due in the next seven days." />
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/60 bg-card/85 shadow-lg shadow-black/5">
          <CardHeader>
            <CardTitle className="text-xl">Recent activity</CardTitle>
            <CardDescription>Fresh updates aggregated from projects, tasks, and comment threads.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {dashboardQuery.isLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-24 animate-pulse rounded-2xl bg-muted/60" />
              ))
            ) : dashboard?.recentActivity.length ? (
              dashboard.recentActivity.map((item, index) => (
                <div key={`${item.type}-${item.createdAt}-${index}`} className="rounded-2xl border border-border/60 bg-background/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium text-foreground">{item.title}</p>
                    <Badge variant="secondary" className="rounded-full capitalize">
                      {item.type}
                    </Badge>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.description}</p>
                  <p className="mt-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
              ))
            ) : (
              <EmptyState message="Recent project and task events will appear here once work begins." />
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="rounded-3xl border-border/60 bg-card/85 shadow-lg shadow-black/5">
            <CardHeader>
              <CardTitle className="text-xl">Active projects</CardTitle>
              <CardDescription>Current delivery streams in active status.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {projectsQuery.isLoading ? (
                Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="h-20 animate-pulse rounded-2xl bg-muted/60" />
                ))
              ) : activeProjects.length ? (
                activeProjects.map(project => (
                  <div key={project.id} className="rounded-2xl border border-border/60 bg-background/60 p-4">
                    <p className="font-medium text-foreground">{project.name}</p>
                    <p className="mt-2 text-sm text-muted-foreground">{project.openTaskCount} open tasks · due {formatDateLabel(project.dueDate)}</p>
                  </div>
                ))
              ) : (
                <EmptyState message="No projects are currently marked active." compact />
              )}
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-border/60 bg-card/85 shadow-lg shadow-black/5">
            <CardHeader>
              <CardTitle className="text-xl">Tasks in progress</CardTitle>
              <CardDescription>Work items already underway.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {tasksQuery.isLoading ? (
                Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="h-16 animate-pulse rounded-2xl bg-muted/60" />
                ))
              ) : inProgressTasks.length ? (
                inProgressTasks.map(task => (
                  <div key={task.id} className="rounded-2xl border border-border/60 bg-background/60 p-4">
                    <p className="font-medium text-foreground">{task.title}</p>
                    <p className="mt-2 text-sm text-muted-foreground">{task.projectName} · due {formatDateLabel(task.dueDate)}</p>
                  </div>
                ))
              ) : (
                <EmptyState message="No tasks are currently marked in progress." compact />
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/10 p-4">
      <p className="text-xs uppercase tracking-[0.24em] text-slate-200/75">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-white">{value}</p>
    </div>
  );
}

function OverviewCard({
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

function EmptyState({ message, compact = false }: { message: string; compact?: boolean }) {
  return (
    <div className={`rounded-2xl border border-dashed border-border/60 bg-background/60 text-center ${compact ? "p-6" : "p-8"}`}>
      <p className="text-sm leading-6 text-muted-foreground">{message}</p>
    </div>
  );
}

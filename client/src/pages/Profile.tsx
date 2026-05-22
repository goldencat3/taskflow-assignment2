import { useAuth } from "@/_core/hooks/useAuth";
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
import { trpc } from "@/lib/trpc";
import { BriefcaseBusiness, CheckCircle2, Shield, UserRound } from "lucide-react";
import { useMemo } from "react";

export default function Profile() {
  const { user, logout } = useAuth();
  const projectsQuery = trpc.projects.list.useQuery();
  const assignedTasksQuery = trpc.tasks.list.useQuery(
    useMemo(
      () => ({
        assigneeUserId: user?.id,
        sortBy: "dueDate" as const,
        sortDirection: "asc" as const,
      }),
      [user?.id],
    ),
    { enabled: Boolean(user?.id) },
  );

  const visibleProjects = projectsQuery.data ?? [];
  const assignedTasks = assignedTasksQuery.data ?? [];

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[2rem] border border-border/60 bg-[linear-gradient(135deg,oklch(0.28_0.03_260),oklch(0.18_0.02_260)_55%,oklch(0.2_0.03_210))] p-6 shadow-2xl shadow-black/10 md:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="h-20 w-20 border border-white/15 bg-white/10">
              <AvatarFallback className="bg-white/15 text-2xl font-semibold text-white">
                {user?.name?.charAt(0).toUpperCase() ?? "U"}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-2">
              <Badge className="w-fit rounded-full bg-white/10 px-3 py-1 text-xs uppercase tracking-[0.2em] text-white hover:bg-white/10">
                Profile hub
              </Badge>
              <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">{user?.name || "Workspace member"}</h1>
              <p className="text-sm text-slate-200/90">{user?.email || "No email available"}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Badge variant="secondary" className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-white capitalize">
              <Shield className="mr-2 h-4 w-4" />
              {user?.role === "admin" ? "System admin" : "Workspace member"}
            </Badge>
            <Button variant="outline" className="rounded-2xl border-white/20 bg-white/5 text-white hover:bg-white/10" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <ProfileMetric label="Visible projects" value={String(visibleProjects.length)} description="Projects currently available through your memberships or admin role" icon={BriefcaseBusiness} />
        <ProfileMetric label="Assigned tasks" value={String(assignedTasks.length)} description="Tasks currently assigned to you across the workspace" icon={CheckCircle2} />
        <ProfileMetric label="Account type" value={user?.role === "admin" ? "Admin" : "Member"} description="System-level access used for permissions and moderation" icon={UserRound} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.1fr_1.4fr]">
        <Card className="rounded-3xl border-border/60 bg-card/85 shadow-lg shadow-black/5">
          <CardHeader>
            <CardTitle>Account summary</CardTitle>
            <CardDescription>Core identity and access information for the authenticated user.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ProfileField label="Display name" value={user?.name || "Not available"} />
            <ProfileField label="Email" value={user?.email || "Not available"} />
            <ProfileField label="System role" value={user?.role || "Not available"} />
            <ProfileField label="Member projects" value={String(visibleProjects.filter(project => project.memberRole).length)} />
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border/60 bg-card/85 shadow-lg shadow-black/5">
          <CardHeader>
            <CardTitle>Assigned work</CardTitle>
            <CardDescription>Tasks currently owned by this account, sorted by due date.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {assignedTasksQuery.isLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-20 animate-pulse rounded-2xl bg-muted/60" />
              ))
            ) : assignedTasks.length > 0 ? (
              assignedTasks.map(task => (
                <div key={task.id} className="rounded-2xl border border-border/60 bg-background/60 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="font-medium text-foreground">{task.title}</p>
                      <p className="text-sm text-muted-foreground">{task.projectName}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className="rounded-full capitalize">{task.status.replace("_", " ")}</Badge>
                      <Badge variant="secondary" className="rounded-full capitalize">{task.priority}</Badge>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    Due {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "when scheduled"}
                  </p>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/60 bg-background/60 p-8 text-center">
                <p className="text-sm text-muted-foreground">No tasks are currently assigned to this account.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function ProfileMetric({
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

function ProfileField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-background/60 p-4">
      <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

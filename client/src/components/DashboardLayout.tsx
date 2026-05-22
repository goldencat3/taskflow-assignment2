import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { getLoginUrl } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import {
  BriefcaseBusiness,
  LayoutDashboard,
  ListTodo,
  LogOut,
  PanelLeft,
  Shield,
  UserCircle2,
} from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";

const workspaceItems = [
  { icon: LayoutDashboard, label: "Overview", path: "/" },
  { icon: BriefcaseBusiness, label: "Projects", path: "/projects" },
  { icon: ListTodo, label: "Tasks", path: "/tasks" },
] as const;

const accountItems = [{ icon: UserCircle2, label: "Profile", path: "/profile" }] as const;

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 288;
const MIN_WIDTH = 220;
const MAX_WIDTH = 420;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user } = useAuth();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  if (loading) {
    return <DashboardLayoutSkeleton />;
  }

  if (!user) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_oklch(0.72_0.18_250_/_0.22),_transparent_38%),radial-gradient(circle_at_bottom_left,_oklch(0.68_0.14_180_/_0.18),_transparent_32%)]" />
        <div className="relative mx-4 w-full max-w-lg rounded-3xl border border-border/60 bg-card/90 p-10 text-center shadow-2xl shadow-black/15 backdrop-blur">
          <Badge className="mb-5 bg-primary/15 text-primary hover:bg-primary/15">TaskFlow Workspace</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-card-foreground">Sign in to continue</h1>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Access to projects, tasks, and collaboration tools is available after authentication through the
            workspace account.
          </p>
          <Button
            onClick={() => {
              window.location.href = getLoginUrl();
            }}
            size="lg"
            className="mt-8 w-full rounded-2xl"
          >
            Continue to sign in
          </Button>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>{children}</DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
};

function NavigationSection({
  title,
  items,
  currentPath,
  onNavigate,
  collapsed,
}: {
  title: string;
  items: ReadonlyArray<{ icon: React.ComponentType<{ className?: string }>; label: string; path: string }>;
  currentPath: string;
  onNavigate: (path: string) => void;
  collapsed: boolean;
}) {
  return (
    <div className="space-y-2 px-2 pb-3 pt-1">
      {!collapsed ? (
        <p className="px-2 text-[11px] font-medium uppercase tracking-[0.24em] text-muted-foreground/80">{title}</p>
      ) : null}
      <SidebarMenu>
        {items.map(item => {
          const isActive = currentPath === item.path;
          return (
            <SidebarMenuItem key={item.path}>
              <SidebarMenuButton
                isActive={isActive}
                onClick={() => onNavigate(item.path)}
                tooltip={item.label}
                className="h-11 rounded-2xl text-sm font-medium"
              >
                <item.icon className={isActive ? "h-4 w-4 text-primary" : "h-4 w-4"} />
                <span>{item.label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </div>
  );
}

function DashboardLayoutContent({ children, setSidebarWidth }: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  const currentItem = [...workspaceItems, ...accountItems].find(item => item.path === location);

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (!isResizing) return;

      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const nextWidth = event.clientX - sidebarLeft;
      if (nextWidth >= MIN_WIDTH && nextWidth <= MAX_WIDTH) {
        setSidebarWidth(nextWidth);
      }
    };

    const handleMouseUp = () => setIsResizing(false);

    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar collapsible="icon" className="border-r border-sidebar-border/60 bg-sidebar/95" disableTransition={isResizing}>
          <SidebarHeader className="border-b border-sidebar-border/70 px-3 py-4">
            <div className="flex items-center gap-3">
              <button
                onClick={toggleSidebar}
                className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sidebar-accent/70 text-sidebar-foreground transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
              {!isCollapsed ? (
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-semibold tracking-[0.18em] text-sidebar-foreground/70 uppercase">TaskFlow</p>
                  <p className="truncate text-base font-semibold text-sidebar-foreground">Delivery workspace</p>
                </div>
              ) : null}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0 px-1 py-4">
            <NavigationSection
              title="Workspace"
              items={workspaceItems}
              currentPath={location}
              onNavigate={setLocation}
              collapsed={isCollapsed}
            />
            <NavigationSection
              title="Profile"
              items={accountItems}
              currentPath={location}
              onNavigate={setLocation}
              collapsed={isCollapsed}
            />
          </SidebarContent>

          <SidebarFooter className="border-t border-sidebar-border/70 p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex w-full items-center gap-3 rounded-2xl border border-sidebar-border/80 bg-sidebar-accent/50 px-2.5 py-2.5 text-left transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center">
                  <Avatar className="h-10 w-10 border border-sidebar-border/80 bg-sidebar-primary/10">
                    <AvatarFallback className="bg-sidebar-primary/15 text-sm font-semibold text-sidebar-foreground">
                      {user?.name?.charAt(0).toUpperCase() ?? "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                    <p className="truncate text-sm font-semibold text-sidebar-foreground">{user?.name || "Workspace user"}</p>
                    <p className="mt-1 truncate text-xs text-sidebar-foreground/70">{user?.email || "No email available"}</p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-2xl">
                <DropdownMenuItem className="gap-2">
                  <Shield className="h-4 w-4" />
                  <span>{user?.role === "admin" ? "System admin" : "Workspace member"}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={logout}
                  className="gap-2 text-destructive focus:text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>

        <div
          className={`absolute right-0 top-0 h-full w-1 cursor-col-resize transition-colors hover:bg-primary/20 ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => {
            if (!isCollapsed) {
              setIsResizing(true);
            }
          }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset className="bg-background">
        {isMobile ? (
          <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border/60 bg-background/90 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-9 w-9 rounded-xl border border-border/60 bg-card/70" />
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">TaskFlow</p>
                <p className="text-sm font-semibold text-foreground">{currentItem?.label ?? "Workspace"}</p>
              </div>
            </div>
            <Badge variant="secondary" className="rounded-full px-3 py-1 text-[11px] uppercase tracking-[0.18em]">
              {user?.role}
            </Badge>
          </div>
        ) : null}
        <main className="min-h-screen flex-1 p-4 md:p-6">{children}</main>
      </SidebarInset>
    </>
  );
}

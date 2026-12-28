"use client";

import { useRouter } from "next/navigation";
import { LogOutIcon, MoreVerticalIcon, ShieldCheck } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { authApi } from "@/lib/api";
import { cn } from "@/lib/utils";

function formatRoleLabel(role?: string) {
  switch (role) {
    case "SUPER_ADMIN":
      return "Super Admin";
    case "ADMIN":
      return "Admin";
    case "MANAGER":
      return "Manager";
    case "TEACHER":
      return "Teacher";
    default:
      return role || "Staff";
  }
}

function roleBadgeStyle(role?: string) {
  switch (role) {
    case "SUPER_ADMIN":
      return "bg-violet-500/15 text-violet-400 border-violet-500/30";
    case "ADMIN":
      return "bg-sky-500/15 text-sky-400 border-sky-500/30";
    case "MANAGER":
      return "bg-amber-500/15 text-amber-400 border-amber-500/30";
    case "TEACHER":
      return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function getInitials(name: string, email: string) {
  const src = (name || email || "U").trim();
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

export function NavUser({
  user,
  lang,
}: {
  user: {
    name: string;
    email: string;
    role?: string;
    avatar?: string;
  };
  lang?: string;
}) {
  const { isMobile } = useSidebar();
  const router = useRouter();

  const handleLogout = () => {
    authApi.logout();
    router.push(`/${lang || "en"}/login`);
  };

  const initials = getInitials(user.name, user.email);
  const roleLabel = formatRoleLabel(user.role);

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="h-8 w-8 rounded-lg">
                <AvatarFallback className="rounded-lg text-xs font-semibold bg-primary/10 text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight gap-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate font-medium">{user.name}</span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full border px-1.5 py-0 text-[10px] font-medium leading-4",
                      roleBadgeStyle(user.role),
                    )}
                  >
                    {roleLabel}
                  </span>
                </div>
                <span className="truncate text-xs text-muted-foreground">
                  {user.email}
                </span>
              </div>
              <MoreVerticalIcon className="ml-auto size-4 shrink-0" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2.5 px-2 py-2 text-left text-sm">
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarFallback className="rounded-lg text-xs font-semibold bg-primary/10 text-primary">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight gap-0.5">
                  <span className="truncate font-medium">{user.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </span>
                  <span
                    className={cn(
                      "mt-1 inline-flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                      roleBadgeStyle(user.role),
                    )}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {roleLabel}
                  </span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleLogout}
              className="text-red-600 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
            >
              <LogOutIcon className="mr-2 h-4 w-4" />
              {lang === "uz" ? "Chiqish" : "Log out"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/format";
import { requirePageSession } from "@/modules/auth/page-guard";
import { LogoutButton } from "@/components/app/logout-button";
import { SidebarNav } from "@/components/app/sidebar-nav";

export const dynamic = "force-dynamic";

const roleLabels: Record<string, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  member: "Membro",
  viewer: "Leitor",
};

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requirePageSession();
  const roleLabel = roleLabels[session.roleKey] ?? session.roleKey;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="hidden border-r border-line bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="flex h-14 items-center px-4">
          <Brand href="/dashboard" />
        </div>

        <div className="mx-3 rounded-[10px] border border-line bg-surface-2 px-3 py-2.5">
          <p className="truncate text-[13px] font-medium">{session.organization.name}</p>
          <div className="mt-1 flex items-center gap-2">
            <Badge tone="accent">
              {session.organization.planKey === "free" ? "Gratuito" : session.organization.planKey}
            </Badge>
            <span className="text-[11px] text-muted">{roleLabel}</span>
          </div>
        </div>

        <div className="mt-3 flex-1 px-3">
          <SidebarNav />
        </div>

        <div className="border-t border-line p-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-semibold text-white dark:text-[#1a1917]"
            >
              {initials(session.user.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{session.user.name}</p>
              <p className="truncate text-[11px] text-muted">{session.user.email}</p>
            </div>
          </div>
          <LogoutButton className="mt-1.5 w-full" />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <div className="lg:hidden">
              <Brand href="/dashboard" compact />
            </div>
            <div className="hidden min-w-0 text-[13px] text-muted lg:block">
              <span className="truncate">{session.organization.name}</span>
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <ThemeToggle className="hidden sm:inline-flex" />
              <div className="lg:hidden">
                <LogoutButton />
              </div>
            </div>
          </div>
          <div className="border-t border-line px-3 py-2 lg:hidden">
            <SidebarNav orientation="horizontal" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

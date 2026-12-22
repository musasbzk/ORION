"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Settings, ShieldCheck, Users, Sparkles, Wand2, PenTool, Layers, GitBranch } from "lucide-react";
import { cn } from "@/lib/cn";

const items = [
  { href: "/dashboard", label: "Painel", icon: LayoutDashboard },
  { href: "/studio", label: "Studio", icon: Sparkles },
  { href: "/studio/universal", label: "Universal", icon: Layers },
  { href: "/studio/tools", label: "Ferramentas", icon: Wand2 },
  { href: "/studio/editor", label: "Editor", icon: PenTool },
  { href: "/workflow", label: "Workflows", icon: GitBranch },
  { href: "/team", label: "Equipe", icon: Users },
  { href: "/settings", label: "Configurações", icon: Settings },
  { href: "/security", label: "Segurança", icon: ShieldCheck },
];

export function SidebarNav({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  // Vence o href mais específico (ex.: /studio/editor em vez de /studio).
  const activeHref = items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav
      aria-label="Navegação principal"
      className={cn(
        orientation === "vertical"
          ? "flex flex-col gap-0.5"
          : "flex items-center gap-1 overflow-x-auto",
      )}
    >
      {items.map((item) => {
        const active = activeHref === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2.5 rounded-[9px] text-[13px] font-medium transition-colors",
              orientation === "vertical" ? "h-9 px-2.5" : "h-9 shrink-0 px-3",
              active
                ? "bg-accent-soft text-accent-hover dark:text-accent"
                : "text-muted hover:bg-surface-2 hover:text-ink",
            )}
          >
            <item.icon size={17} aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { cn } from "@/lib/cn";

type Tone = "error" | "success" | "info";

const styles: Record<Tone, string> = {
  error: "border-danger/30 bg-danger/8 text-danger",
  success: "border-success/30 bg-success/8 text-success",
  info: "border-line bg-surface-2 text-ink",
};

const icons: Record<Tone, ReactNode> = {
  error: <CircleAlert size={16} aria-hidden />,
  success: <CircleCheck size={16} aria-hidden />,
  info: <Info size={16} aria-hidden />,
};

export function Alert({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: Tone;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex gap-2.5 rounded-[10px] border px-3 py-2.5 text-[13px] leading-5", styles[tone], className)}
    >
      <span className="mt-0.5 shrink-0">{icons[tone]}</span>
      <div className="min-w-0">
        {title ? <p className="font-medium">{title}</p> : null}
        <div className={cn(title && "mt-0.5", tone === "info" && "text-muted")}>{children}</div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { cn } from "@/lib/cn";
import { APP_NAME } from "@/lib/config";

/** Marca provisória do projeto (codinome ORION). Substituível quando o branding fechar. */
export function Brand({
  href = "/",
  className,
  compact = false,
}: {
  href?: string;
  className?: string;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 rounded-md text-ink", className)}
      aria-label={`${APP_NAME} — início`}
    >
      <span
        aria-hidden
        className="grid size-8 place-items-center rounded-[9px] bg-accent text-white dark:text-[#1a1917]"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
          <path
            d="M12 2v3M12 19v3M2 12h3M19 12h3"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!compact ? (
        <span className="text-[15px] font-semibold tracking-[0.14em]">{APP_NAME}</span>
      ) : null}
    </Link>
  );
}

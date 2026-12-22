import { notFound } from "next/navigation";
import { ToolRunner } from "@/components/tools/tool-runner";
import { getToolDefinition } from "@/modules/tools/catalog";
import { requirePageSession } from "@/modules/auth/page-guard";
import { requirePermission } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";

export const metadata = { title: "Ferramenta" };
export const dynamic = "force-dynamic";

export default async function ToolPage({ params }: { params: Promise<{ toolId: string }> }) {
  const { toolId } = await params;
  const definition = getToolDefinition(toolId);
  if (!definition) notFound();

  const session = await requirePageSession();
  requirePermission(session, PERMISSIONS.taskCreate);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Ferramentas</p>
        <h1 className="mt-1 text-[28px] leading-9 font-semibold tracking-[-0.02em]">{definition.title}</h1>
        <p className="mt-1 text-[13px] leading-5 text-muted">{definition.summary}</p>
      </header>

      <ToolRunner definition={definition} />
    </div>
  );
}

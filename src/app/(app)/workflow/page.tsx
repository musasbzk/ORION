import { WorkflowList } from "@/components/workflow/workflow-list";
import { requirePageSession } from "@/modules/auth/page-guard";
import { requirePermission } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";

export const metadata = { title: "Workflows" };
export const dynamic = "force-dynamic";

export default async function WorkflowPage() {
  const session = await requirePageSession();
  requirePermission(session, PERMISSIONS.workflowRead);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Automação</p>
        <h1 className="mt-1 text-[28px] leading-9 font-semibold tracking-[-0.02em]">Workflow Builder</h1>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          Crie pipelines de automação com DAG visual. Nodes tipados, validação de ciclos, estimativa de custo por node e execução assíncrona.
        </p>
      </header>

      <WorkflowList />
    </div>
  );
}
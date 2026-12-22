import { requirePageSession } from "@/modules/auth/page-guard";
import { requirePermission } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";

export const metadata = { title: "Executar Workflow" };
export const dynamic = "force-dynamic";

export default async function WorkflowExecutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePageSession();
  requirePermission(session, PERMISSIONS.workflowExecute);

  const { id } = await params;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Automação</p>
        <h1 className="mt-1 text-[28px] leading-9 font-semibold tracking-[-0.02em]">Executar Workflow</h1>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          Configure os parâmetros de entrada e inicie a execução. O progresso será mostrado em tempo real.
        </p>
      </header>

      <div className="space-y-4">
        <p className="text-muted">Workflow ID: <code className="font-mono text-[13px]">{id}</code></p>
        <p className="text-[13px] text-muted">
          Página de execução em desenvolvimento. Use a API <code className="font-mono">POST /api/workflows/{id}/execute</code> para iniciar execuções.
        </p>
      </div>
    </div>
  );
}
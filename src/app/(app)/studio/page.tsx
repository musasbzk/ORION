import { AIStudio } from "@/components/ai/ai-studio";
import { requirePageSession } from "@/modules/auth/page-guard";
import { requirePermission } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";

export const metadata = { title: "Studio de IA" };
export const dynamic = "force-dynamic";

export default async function AIStudioPage() {
  const session = await requirePageSession();
  requirePermission(session, PERMISSIONS.taskCreate);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Criação</p>
        <h1 className="mt-1 text-[28px] leading-9 font-semibold tracking-[-0.02em]">Studio de IA</h1>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          Gere imagens e vídeos com modelos de ponta. Custo em créditos mostrado antes de executar.
        </p>
      </header>

      <AIStudio />
    </div>
  );
}
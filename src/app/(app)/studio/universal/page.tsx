import { UniversalStudio } from "@/components/studio/universal-studio";
import { requirePageSession } from "@/modules/auth/page-guard";
import { requirePermission } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";

export const metadata = { title: "Studio Universal" };
export const dynamic = "force-dynamic";

export default async function UniversalStudioPage() {
  const session = await requirePageSession();
  requirePermission(session, PERMISSIONS.taskCreate);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Studio</p>
        <h1 className="mt-1 text-[28px] leading-9 font-semibold tracking-[-0.02em]">
          Studio Universal
        </h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
          Monte o prompt por blocos e veja o resultado em tempo real. Cada modelo tem seu próprio
          adaptador: proporção, duração e negative prompt são validados no servidor — sem assumir
          parâmetros universais.
        </p>
      </header>

      <UniversalStudio />
    </div>
  );
}

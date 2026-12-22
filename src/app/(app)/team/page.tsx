import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { withContext } from "@/db/context";
import { formatDate, initials } from "@/lib/format";
import { requirePageSession } from "@/modules/auth/page-guard";
import { listOrgMembers } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";

export const metadata: Metadata = { title: "Equipe" };
export const dynamic = "force-dynamic";

const roleLabels: Record<string, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  member: "Membro",
  viewer: "Leitor",
};

export default async function TeamPage() {
  const session = await requirePageSession();

  if (!session.permissions.includes(PERMISSIONS.memberRead)) {
    return (
      <div className="space-y-4">
        <h1 className="text-[24px] leading-8 font-semibold tracking-[-0.02em]">Equipe</h1>
        <Alert tone="error" title="Acesso restrito">
          Seu papel não permite visualizar os membros desta organização.
        </Alert>
      </div>
    );
  }

  const db = await getDb();
  const members = await withContext(
    db,
    { organizationId: session.organization.id, userId: session.user.id },
    (tx) => listOrgMembers(tx, session.organization.id),
  );

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Organização</p>
        <h1 className="mt-1 text-[26px] leading-8 font-semibold tracking-[-0.02em]">Equipe</h1>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          {members.length} {members.length === 1 ? "pessoa com acesso" : "pessoas com acesso"} a{" "}
          {session.organization.name}.
        </p>
      </header>

      <Card>
        <CardHeader
          title="Membros ativos"
          description="Somente pessoas desta organização aparecem aqui."
        />
        <CardBody className="pt-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-[11px] font-medium tracking-wide text-muted uppercase">
                  <th scope="col" className="pb-2 pr-4 font-medium">
                    Pessoa
                  </th>
                  <th scope="col" className="pb-2 pr-4 font-medium">
                    Papel
                  </th>
                  <th scope="col" className="pb-2 pr-4 font-medium">
                    Situação
                  </th>
                  <th scope="col" className="pb-2 font-medium">
                    Desde
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {members.map((member) => (
                  <tr key={member.id}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden
                          className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-[11px] font-semibold text-muted"
                        >
                          {initials(member.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium">
                            {member.name}
                            {member.userId === session.user.id ? (
                              <span className="ml-1.5 text-[11px] font-normal text-muted">(você)</span>
                            ) : null}
                          </p>
                          <p className="truncate text-[12px] text-muted">{member.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={member.roleKey === "owner" ? "accent" : "neutral"}>
                        {roleLabels[member.roleKey] ?? member.roleKey}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
                        <span className="size-1.5 rounded-full bg-success" aria-hidden />
                        Ativo
                      </span>
                    </td>
                    <td className="py-3 text-[13px] text-muted">{formatDate(member.joinedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      <Alert tone="info" title="Convites ainda não estão disponíveis">
        O envio de convites, a alteração de papéis e a remoção de membros entram na Fase 2, junto
        com e-mail real. Nenhum botão desta tela simula essas ações.
      </Alert>
    </div>
  );
}

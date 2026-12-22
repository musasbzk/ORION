import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, ShieldCheck, Users, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatDate, firstName } from "@/lib/format";
import { getDb } from "@/db/client";
import { withContext } from "@/db/context";
import { requirePageSession } from "@/modules/auth/page-guard";
import { listSessions } from "@/modules/auth/service";
import { listOrgMembers } from "@/modules/org/context";

export const metadata: Metadata = { title: "Painel" };
export const dynamic = "force-dynamic";

const roleLabels: Record<string, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  member: "Membro",
  viewer: "Leitor",
};

export default async function DashboardPage() {
  const session = await requirePageSession();
  const db = await getDb();

  const members = await withContext(
    db,
    { organizationId: session.organization.id, userId: session.user.id },
    (tx) => listOrgMembers(tx, session.organization.id),
  );
  const sessions = await listSessions(db, session.user.id, session.sessionId);

  const stats = [
    {
      label: "Membros ativos",
      value: String(members.length),
      hint: "incluindo você",
      icon: Users,
    },
    {
      label: "Sessões abertas",
      value: String(sessions.length),
      hint: "dispositivos com acesso",
      icon: ShieldCheck,
    },
    {
      label: "Plano",
      value: session.organization.planKey === "free" ? "Gratuito" : session.organization.planKey,
      hint: "plano da organização",
      icon: Wallet,
    },
  ];

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Painel</p>
          <h1 className="mt-1 text-[28px] leading-9 font-semibold tracking-[-0.02em]">
            Olá, {firstName(session.user.name)}
          </h1>
          <p className="mt-1 text-[13px] leading-5 text-muted">
            {session.organization.name} · {roleLabels[session.roleKey] ?? session.roleKey} · desde{" "}
            {formatDate(session.user.createdAt)}
          </p>
        </div>
        <Badge tone="success">E-mail confirmado</Badge>
      </header>

      <section aria-label="Resumo" className="grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardBody className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium tracking-wide text-muted uppercase">
                  {stat.label}
                </span>
                <stat.icon size={16} className="text-muted" aria-hidden />
              </div>
              <p className="tnum text-[24px] leading-8 font-semibold">{stat.value}</p>
              <p className="text-[12px] leading-4 text-muted">{stat.hint}</p>
            </CardBody>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <Card>
          <CardHeader
            title="Estado da fundação"
            description="Itens implementados e verificados nesta fase."
          />
          <CardBody className="pt-3">
            <ul className="divide-y divide-line">
              {[
                {
                  title: "Conta e organização criadas",
                  detail: `Workspace ${session.organization.slug}`,
                },
                {
                  title: "Autorização por papel",
                  detail: `${session.permissions.length} permissões ativas para ${roleLabels[session.roleKey] ?? session.roleKey}`,
                },
                {
                  title: "Auditoria",
                  detail: "Entradas, confirmações e redefinições registradas com IP",
                },
                {
                  title: "Banco versionado",
                  detail: "Migrations aplicadas, incluindo políticas de RLS",
                },
              ].map((item) => (
                <li key={item.title} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                  <span className="mt-1 grid size-4 shrink-0 place-items-center rounded-full bg-success/15 text-success">
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden>
                      <path
                        d="M2.5 6.2 4.8 8.5 9.5 3.8"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium">{item.title}</p>
                    <p className="text-[12px] leading-4 text-muted">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Comece a criar" description="Acesse as ferramentas do seu espaço." />
          <CardBody className="space-y-3 pt-3">
            <p className="text-[13px] leading-5 text-muted">
              Crie imagens e vídeos no Studio, organize personagens e monte fluxos de produção.
              As gerações exigem um provedor de IA configurado.
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge>Studio</Badge>
              <Badge>Personagens</Badge>
              <Badge>Workflows</Badge>
            </div>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-accent hover:underline"
            >
              Abrir Studio <ArrowRight size={14} aria-hidden />
            </Link>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Organização"
          description="Dados reais do workspace atual."
          action={<Building2 size={16} className="mt-1 text-muted" aria-hidden />}
        />
        <CardBody className="pt-3">
          <dl className="grid gap-4 text-[13px] sm:grid-cols-3">
            <div>
              <dt className="text-[12px] text-muted">Nome</dt>
              <dd className="mt-0.5 font-medium">{session.organization.name}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Identificador</dt>
              <dd className="mt-0.5 font-mono text-[12px]">{session.organization.slug}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Criada em</dt>
              <dd className="mt-0.5 font-medium">{formatDate(session.organization.createdAt)}</dd>
            </div>
          </dl>
        </CardBody>
      </Card>
    </div>
  );
}

import type { Metadata } from "next";
import { ProfileForm } from "@/components/app/profile-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import { requirePageSession } from "@/modules/auth/page-guard";

export const metadata: Metadata = { title: "Configurações" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requirePageSession();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Preferências</p>
        <h1 className="mt-1 text-[26px] leading-8 font-semibold tracking-[-0.02em]">Configurações</h1>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          Perfil, aparência e dados do workspace.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader title="Perfil" description="Como seu nome aparece para a equipe." />
          <CardBody className="pt-4">
            <ProfileForm defaultName={session.user.name} email={session.user.email} />
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Aparência" description="Aplicado apenas neste navegador." />
            <CardBody className="pt-4">
              <ThemeToggle />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Workspace" description="Somente leitura nesta fase." />
            <CardBody className="space-y-3 pt-4 text-[13px]">
              <div>
                <p className="text-[12px] text-muted">Organização</p>
                <p className="mt-0.5 font-medium">{session.organization.name}</p>
              </div>
              <div>
                <p className="text-[12px] text-muted">Identificador</p>
                <p className="mt-0.5 font-mono text-[12px]">{session.organization.slug}</p>
              </div>
              <div>
                <p className="text-[12px] text-muted">Plano</p>
                <p className="mt-1">
                  <Badge tone="accent">
                    {session.organization.planKey === "free" ? "Gratuito" : session.organization.planKey}
                  </Badge>
                </p>
              </div>
              <div>
                <p className="text-[12px] text-muted">Conta criada em</p>
                <p className="mt-0.5">{formatDate(session.user.createdAt)}</p>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}

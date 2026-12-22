import type { Metadata } from "next";
import { PasswordForm } from "@/components/app/password-form";
import { SessionsPanel } from "@/components/app/sessions-panel";
import { LogoutButton } from "@/components/app/logout-button";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { requirePageSession } from "@/modules/auth/page-guard";
import { listSessions } from "@/modules/auth/service";

export const metadata: Metadata = { title: "Segurança" };
export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const session = await requirePageSession();
  const db = await getDb();
  const sessions = await listSessions(db, session.user.id, session.sessionId);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-medium tracking-wide text-muted uppercase">Conta</p>
        <h1 className="mt-1 text-[26px] leading-8 font-semibold tracking-[-0.02em]">Segurança</h1>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          Senha, sessões ativas e encerramento de acesso.
        </p>
      </header>

      <Card>
        <CardHeader
          title="Alterar senha"
          description="Trocar a senha encerra todas as outras sessões automaticamente."
        />
        <CardBody className="pt-4">
          <PasswordForm />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Sessões ativas"
          description="Dispositivos com acesso a esta conta agora."
        />
        <CardBody className="pt-4">
          <SessionsPanel
            sessions={sessions.map((item) => ({
              id: item.id,
              ip: item.ip,
              userAgent: item.userAgent,
              createdAt: item.createdAt.toISOString(),
              lastUsedAt: item.lastUsedAt.toISOString(),
              expiresAt: item.expiresAt.toISOString(),
              current: item.current,
            }))}
          />
        </CardBody>
        <CardFooter className="justify-between">
          <p className="text-[12px] leading-4 text-muted">
            Encerrar a sessão atual exige entrar novamente.
          </p>
          <LogoutButton />
        </CardFooter>
      </Card>
    </div>
  );
}

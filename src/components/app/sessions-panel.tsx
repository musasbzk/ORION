"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Monitor, ShieldOff } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/lib/api-client";
import { describeDevice, formatDateTime } from "@/lib/format";

export interface SessionView {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  current: boolean;
}

export function SessionsPanel({ sessions }: { sessions: SessionView[] }) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function revokeOthers() {
    if (!window.confirm("Encerrar todas as outras sessões? Os outros dispositivos precisarão entrar de novo.")) {
      return;
    }
    setPending("all");
    setError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ revoked: number }>("/api/account/sessions", {
        method: "DELETE",
      });
      setNotice(
        result.revoked > 0
          ? `${result.revoked} ${result.revoked === 1 ? "sessão encerrada" : "sessões encerradas"}.`
          : "Não havia outras sessões abertas.",
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ClientApiError ? caught.message : "Não foi possível encerrar as sessões.");
    } finally {
      setPending(null);
    }
  }

  async function revokeOne(id: string) {
    setPending(id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/account/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
      setNotice("Sessão encerrada.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ClientApiError ? caught.message : "Não foi possível encerrar a sessão.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <ul className="divide-y divide-line rounded-[10px] border border-line">
        {sessions.map((session) => (
          <li key={session.id} className="flex flex-wrap items-center gap-3 px-3.5 py-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-surface-2 text-muted">
              <Monitor size={16} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[13px] font-medium">
                {describeDevice(session.userAgent)}
                {session.current ? <Badge tone="accent">Esta sessão</Badge> : null}
              </p>
              <p className="text-[12px] leading-4 text-muted">
                {session.ip ? `IP ${session.ip} · ` : ""}último uso em {formatDateTime(session.lastUsedAt)} ·
                expira em {formatDateTime(session.expiresAt)}
              </p>
            </div>
            {!session.current ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => revokeOne(session.id)}
                loading={pending === session.id}
                icon={<ShieldOff size={14} aria-hidden />}
              >
                Encerrar
              </Button>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="flex justify-end">
        <Button variant="secondary" size="sm" onClick={revokeOthers} loading={pending === "all"}>
          Encerrar outras sessões
        </Button>
      </div>
    </div>
  );
}

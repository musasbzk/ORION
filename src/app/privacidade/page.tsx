"use client";

import { useState } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";
import { Alert } from "@/components/ui/alert";
import { Download, Trash2, Loader2, ShieldCheck, FileText, Clock, XCircle } from "lucide-react";

type LgpdRequest = {
  id: string;
  type: "export" | "deletion";
  status: "pending" | "processing" | "completed" | "failed";
  requestedAt: string;
  processedAt: string | null;
  completedAt: string | null;
  downloadUrl: string | null;
  error: string | null;
};

export default function PrivacyPage() {
  const [requests, setRequests] = useState<LgpdRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<"export" | "deletion" | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  async function fetchRequests() {
    setLoading(true);
    try {
      const res = await fetch("/api/lgpd/requests", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setRequests(data.requests ?? []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  async function requestExport() {
    setActionLoading("export");
    try {
      const res = await fetch("/api/lgpd/export", { method: "POST", credentials: "include" });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `lgpd-export-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        showToast("success", "Exportação concluída. O arquivo foi baixado.");
        fetchRequests();
      } else {
        const err = await res.json().catch(() => ({ error: { message: "Falha na exportação" } }));
        showToast("error", err.error?.message ?? "Falha na exportação");
      }
    } catch {
      showToast("error", "Erro de rede ao solicitar exportação");
    } finally {
      setActionLoading(null);
    }
  }

  async function requestDeletion() {
    if (!window.confirm("Esta ação é irreversível. Seus dados pessoais serão eliminados (LGPD Art. 18, VI). Continuar?")) return;
    if (!window.confirm("Confirma a eliminação definitiva dos seus dados? Sua conta será desativada.")) return;

    setActionLoading("deletion");
    try {
      const res = await fetch("/api/lgpd/deletion", { method: "POST", credentials: "include" });
      if (res.ok) {
        showToast("success", "Dados eliminados. Você será redirecionado ao login.");
        fetchRequests();
        setTimeout(() => window.location.href = "/logout", 2000);
      } else {
        const err = await res.json().catch(() => ({ error: { message: "Falha na eliminação" } }));
        showToast("error", err.error?.message ?? "Falha na eliminação");
      }
    } catch {
      showToast("error", "Erro de rede ao solicitar eliminação");
    } finally {
      setActionLoading(null);
    }
  }

  function showToast(type: "success" | "error", message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getStatusBadge(status: LgpdRequest["status"]) {
    const map: Record<LgpdRequest["status"], { label: string; tone: "neutral" | "accent" | "success" | "warning" | "danger" }> = {
      pending: { label: "Pendente", tone: "warning" },
      processing: { label: "Processando", tone: "accent" },
      completed: { label: "Concluído", tone: "success" },
      failed: { label: "Falhou", tone: "danger" },
    };
    const { label, tone } = map[status];
    return <Badge tone={tone}>{label}</Badge>;
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-5">
          <Brand />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">
        <div className="flex items-center gap-2">
          <Badge tone="success">
            <ShieldCheck className="mr-1 h-3 w-3" /> LGPD Art. 18 — Direitos do titular
          </Badge>
          <span className="text-[12px] text-muted">Conforme Lei 13.709/2018</span>
        </div>

        <h1 className="mt-4 text-[30px] leading-9 font-semibold tracking-[-0.02em]">
          Privacidade e controle de dados
        </h1>
        <p className="mt-2 text-[13px] leading-5 text-muted">
          Exercite seus direitos de acesso (exportação) e eliminação de dados pessoais.
        </p>

        {toast && (
          <Alert tone={toast.type === "success" ? "success" : "error"} title={toast.message} className="mt-6">
            {toast.type === "success" ? "✓" : "✕"}
          </Alert>
        )}

        {/* Actions */}
        <Card className="mt-8">
          <CardHeader
            title="Solicitações LGPD"
            description="Uma solicitação por tipo a cada 24 horas."
          />
          <CardBody className="pt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="border-primary/20 bg-primary/5 p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Download className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold">Exportar meus dados</h3>
                    <p className="text-[12px] text-muted mt-0.5">
                      Recebe um JSON completo com todos os dados da sua conta nesta organização.
                    </p>
                  </div>
                </div>
                <Button
                  className="mt-4 w-full"
                  onClick={requestExport}
                  disabled={actionLoading === "export" || loading}
                >
                  {actionLoading === "export" ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Preparando...
                    </>
                  ) : (
                    <>
                      <Download className="mr-2 h-4 w-4" />
                      Baixar exportação
                    </>
                  )}
                </Button>
              </Card>

              <Card className="border-destructive/20 bg-destructive/5 p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold">Eliminar meus dados</h3>
                    <p className="text-[12px] text-muted mt-0.5">
                      Exclusão irreversível dos dados pessoais (LGPD Art. 18, VI).
                      A conta será desativada.
                    </p>
                  </div>
                </div>
                <Button
                  variant="danger"
                  className="mt-4 w-full"
                  onClick={requestDeletion}
                  disabled={actionLoading === "deletion" || loading}
                >
                  {actionLoading === "deletion" ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Eliminando...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Eliminar dados
                    </>
                  )}
                </Button>
              </Card>
            </div>
          </CardBody>
        </Card>

        {/* History */}
        <Card className="mt-8">
          <CardHeader
            title="Histórico de solicitações"
            description="Suas solicitações de exportação e eliminação."
          />
          <CardBody className="pt-4">
            {loading ? (
              <div className="flex items-center justify-center py-8 text-muted">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando...
              </div>
            ) : requests.length === 0 ? (
              <p className="text-muted text-center py-8">Nenhuma solicitação registrada.</p>
            ) : (
              <div className="space-y-3">
                {requests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-line"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                          req.type === "export" ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
                        }`}
                      >
                        {req.type === "export" ? <FileText className="h-5 w-5" /> : <Trash2 className="h-5 w-5" />}
                      </div>
                      <div>
                        <p className="font-medium capitalize">{req.type === "export" ? "Exportação" : "Eliminação"}</p>
                        <p className="text-[12px] text-muted">Solicitada em {formatDate(req.requestedAt)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {getStatusBadge(req.status)}
                      {req.status === "failed" && req.error && (
                        <span className="text-[12px] text-destructive">{req.error}</span>
                      )}
                      {req.status === "completed" && req.type === "export" && req.downloadUrl && (
                        <span className="text-[12px] text-success">
                          <FileText className="inline mr-1 h-3 w-3" /> Arquivo baixado
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* Information sections */}
        <div className="mt-10 space-y-8 text-[14px] leading-6">
          <section className="space-y-2">
            <h2 className="text-[18px] leading-7 font-semibold flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" /> Dados tratados
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-muted">
              <li>Nome e e-mail informados no cadastro.</li>
              <li>Hash da senha (scrypt). A senha em si nunca é armazenada.</li>
              <li>Registros de sessão: endereço IP, identificação do navegador, datas de criação, último uso, expiração e revogação.</li>
              <li>Trilha de auditoria: ações como cadastro, entrada, saída, confirmação de e-mail e redefinição de senha, com ator, organização, IP e horário.</li>
              <li>Vínculo com a organização e o papel exercido (proprietário, admin, membro, leitor).</li>
              <li>Ativos gerados (imagens, vídeos), personagens, workflows, produtos e campanhas vinculados ao seu usuário.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[18px] leading-7 font-semibold flex items-center gap-2">
              <FileText className="h-5 w-5" /> O que a exportação inclui
            </h2>
            <p className="text-muted">
              O arquivo JSON contém todas as tabelas relacionadas ao seu usuário na organização:
              perfil, sessões, auditoria, ativos, personagens, tarefas de IA, sessões do editor,
              templates, workflows, produtos, campanhas, templates de anúncio, produtos minerados,
              assets comerciais, lançamentos de crédito, convites e transações.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[18px] leading-7 font-semibold flex items-center gap-2">
              <Trash2 className="h-5 w-5" /> O que a eliminação faz
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-muted">
              <li>Anonimiza o usuário (nome → "Usuário removido (LGPD)", e-mail → hash@lgpd.local).</li>
              <li>Soft-delete de todas as entidades criadas pelo usuário (ativos, personagens, tarefas, templates, workflows, produtos, campanhas, etc.).</li>
              <li>Marca membership como "removed_lgpd".</li>
              <li>Anonimiza logs de auditoria (remove actorUserId).</li>
              <li>Registra a eliminação na auditoria para compliance.</li>
              <li>Revoga a sessão atual e redireciona para logout.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[18px] leading-7 font-semibold flex items-center gap-2">
              <Clock className="h-5 w-5" /> Cookies e retenção
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-muted">
              <li>Cookie de sessão: httpOnly, SameSite=Lax, 7 dias (ou até revogação).</li>
              <li>Preferência de tema: apenas localStorage do navegador.</li>
              <li>Sessões expiram em 7 dias ou quando revogadas.</li>
              <li>Links de confirmação de e-mail: 24h; redefinição de senha: 60 min.</li>
              <li>Registros de auditoria: mantidos enquanto a conta existir (7 anos para compliance financeiro/jurídico).</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[18px] leading-7 font-semibold flex items-center gap-2">
              <XCircle className="h-5 w-5" /> Limitações atuais
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-muted">
              <li>Rate limit: 1 solicitação por tipo a cada 24 horas por usuário.</li>
              <li>Exportação síncrona (pode demorar se houver muitos dados). Em produção será assíncrona com download via link assinado.</li>
              <li>Eliminação é imediata e irreversível — sem período de arrependimento automatizado.</li>
              <li>Não há portal de consentimento granular (voz/rosto) — será implementado em fase posterior.</li>
            </ul>
          </section>
        </div>

        <p className="mt-10 border-t border-line pt-5 text-[12px] leading-4 text-muted">
          <Link href="/dashboard" className="underline underline-offset-2 hover:text-ink">
            Voltar ao painel
          </Link>
        </p>
      </main>
    </div>
  );
}
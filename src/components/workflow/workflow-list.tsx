"use client";

import { useEffect, useState } from "react";
import { Plus, Search, MoreVertical, Edit, Trash2, Play, Copy } from "lucide-react";
import { apiRequest, ClientApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  status: "draft" | "active" | "archived";
  estimatedCredits: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

interface WorkflowListResponse {
  workflows: Workflow[];
  total: number;
}

const STATUS_LABELS: Record<Workflow["status"], string> = {
  draft: "Rascunho",
  active: "Ativo",
  archived: "Arquivado",
};

const STATUS_TONES: Record<Workflow["status"], "neutral" | "accent" | "success" | "warning" | "danger"> = {
  draft: "neutral",
  active: "success",
  archived: "warning",
};

export function WorkflowList() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<Workflow["status"] | "all">("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const fetchWorkflows = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: String(pageSize),
        offset: String((page - 1) * pageSize),
      });
      if (statusFilter !== "all") params.set("status", statusFilter);

      const response = await apiRequest<WorkflowListResponse>(`/api/workflows?${params.toString()}`);
      setWorkflows(response.workflows);
      setTotal(response.total);
    } catch (error) {
      console.error("Erro ao buscar workflows:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkflows();
  }, [page, statusFilter]);

  const filteredWorkflows = workflows.filter((w) => {
    if (search && !w.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (w.description && !w.description.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleDelete = async (workflow: Workflow) => {
    if (!window.confirm(`Excluir o workflow "${workflow.name}"?`)) return;
    try {
      await apiRequest(`/api/workflows/${workflow.id}`, { method: "DELETE" });
      setWorkflows((prev) => prev.filter((w) => w.id !== workflow.id));
      setTotal((prev) => prev - 1);
    } catch (error) {
      alert(error instanceof ClientApiError ? error.message : "Não foi possível excluir.");
    }
  };

  const handleDuplicate = async (workflow: Workflow) => {
    try {
      const response = await apiRequest<{ workflow: Workflow }>("/api/workflows", {
        method: "POST",
        body: JSON.stringify({
          name: `${workflow.name} (cópia)`,
          description: workflow.description,
          nodes: [], // Will be fetched from the original
          edges: [],
          inputSchema: {},
        }),
      });
      // TODO: Fetch full workflow and duplicate nodes/edges
      fetchWorkflows();
    } catch (error) {
      alert(error instanceof ClientApiError ? error.message : "Não foi possível duplicar.");
    }
  };

  const statusTone = (status: Workflow["status"]) => STATUS_TONES[status];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Workflows"
          description={`${total} workflow(s) encontrado(s)`}
          action={
            <Button onClick={() => window.location.href = "/workflow/new"}>
              <Plus size={15} />
              Novo Workflow
            </Button>
          }
        />
        <CardBody className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted" />
              <Input
                placeholder="Buscar por nome ou descrição..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-9"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as any); setPage(1); }}
              className="h-10 px-3 rounded-[10px] border border-line bg-surface text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            >
              <option value="all">Todos os status</option>
              <option value="draft">Rascunho</option>
              <option value="active">Ativo</option>
              <option value="archived">Arquivado</option>
            </select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full border-2 border-accent border-t-transparent size-6" />
            </div>
          ) : filteredWorkflows.length === 0 ? (
            <p className="text-center text-muted py-8">Nenhum workflow encontrado.</p>
          ) : (
            <div className="space-y-3">
              {filteredWorkflows.map((workflow) => (
                <Card key={workflow.id} className="hover:shadow-[var(--shadow-2)] transition-shadow">
                  <CardBody className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[15px] font-semibold truncate">{workflow.name}</h3>
                        <Badge tone={statusTone(workflow.status)}>{STATUS_LABELS[workflow.status]}</Badge>
                        <Badge tone="neutral">v{workflow.version}</Badge>
                      </div>
                      {workflow.description && (
                        <p className="mt-1 text-[13px] text-muted line-clamp-2">{workflow.description}</p>
                      )}
                      <div className="mt-2 flex items-center gap-4 text-[12px] text-muted">
                        <span><strong>{workflow.estimatedCredits}</strong> créditos estimados</span>
                        <span>Atualizado {formatDateTime(workflow.updatedAt)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button variant="ghost" size="sm" onClick={() => window.location.href = `/workflow/${workflow.id}`}>
                        <Edit size={14} />
                        Editar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => window.location.href = `/workflow/${workflow.id}/execute`}>
                        <Play size={14} />
                        Executar
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDuplicate(workflow)}>
                        <Copy size={14} />
                        Duplicar
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => handleDelete(workflow)}>
                        <Trash2 size={14} />
                        Excluir
                      </Button>
                    </div>
                  </CardBody>
                </Card>
              ))}

              {total > pageSize && (
                <CardFooter className="flex items-center justify-between">
                  <span className="text-[13px] text-muted">
                    Página {page} de {Math.ceil(total / pageSize)}
                  </span>
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                      Anterior
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.min(Math.ceil(total / pageSize), p + 1))} disabled={page === Math.ceil(total / pageSize)}>
                      Próxima
                    </Button>
                  </div>
                </CardFooter>
              )}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
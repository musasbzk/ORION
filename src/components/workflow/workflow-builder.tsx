"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Minus, Save, Play, Download, Trash2, Settings, X, Link2, Loader2 } from "lucide-react";
import { apiRequest, ClientApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/cn";
import type { WorkflowNode, WorkflowEdge, WorkflowNodeType } from "@/modules/workflow/service";

interface WorkflowData {
  id: string;
  name: string;
  description: string | null;
  status: "draft" | "active" | "archived";
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  inputSchema: Record<string, unknown>;
  estimatedCredits: number;
  version: number;
  updatedAt: string;
}

const NODE_TYPES: { value: WorkflowNodeType; label: string; color: string; inputs: string[]; outputs: string[] }[] = [
  { value: "generate_image", label: "Gerar Imagem", color: "bg-blue-500", inputs: ["prompt"], outputs: ["image"] },
  { value: "generate_video", label: "Gerar Vídeo", color: "bg-purple-500", inputs: ["prompt", "image"], outputs: ["video"] },
  { value: "upscale_image", label: "Upscale Imagem", color: "bg-cyan-500", inputs: ["image"], outputs: ["image"] },
  { value: "upscale_video", label: "Upscale Vídeo", color: "bg-teal-500", inputs: ["video"], outputs: ["video"] },
  { value: "inpaint", label: "Inpainting", color: "bg-indigo-500", inputs: ["image", "mask", "prompt"], outputs: ["image"] },
  { value: "lipsync", label: "Lip Sync", color: "bg-pink-500", inputs: ["video", "audio"], outputs: ["video"] },
  { value: "tts", label: "Text-to-Speech", color: "bg-orange-500", inputs: ["text"], outputs: ["audio"] },
  { value: "motion_control", label: "Motion Control", color: "bg-red-500", inputs: ["image", "video"], outputs: ["video"] },
  { value: "editor", label: "Editor", color: "bg-amber-500", inputs: ["image"], outputs: ["image"] },
  { value: "condition", label: "Condição", color: "bg-gray-500", inputs: ["value"], outputs: ["true", "false"] },
  { value: "parallel", label: "Paralelo", color: "bg-lime-500", inputs: ["input"], outputs: ["out1", "out2"] },
  { value: "delay", label: "Atraso", color: "bg-slate-500", inputs: ["input"], outputs: ["output"] },
  { value: "webhook", label: "Webhook", color: "bg-emerald-500", inputs: ["payload"], outputs: ["response"] },
  { value: "set_variable", label: "Definir Variável", color: "bg-violet-500", inputs: ["value"], outputs: ["output"] },
];

export function WorkflowBuilder({ workflowId }: { workflowId: string }) {
  const [workflow, setWorkflow] = useState<WorkflowData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null);
  const [showNodePanel, setShowNodePanel] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });

  useEffect(() => {
    const fetchWorkflow = async () => {
      setLoading(true);
      try {
        const response = await apiRequest<WorkflowData>(`/api/workflows/${workflowId}`);
        setWorkflow(response);
      } catch (err) {
        setError(err instanceof ClientApiError ? err.message : "Não foi possível carregar o workflow.");
      } finally {
        setLoading(false);
      }
    };
    fetchWorkflow();
  }, [workflowId]);

  const handleAddNode = (type: WorkflowNodeType) => {
    if (!workflow) return;
    const nodeType = NODE_TYPES.find((nt) => nt.value === type)!;
    const newNode: WorkflowNode = {
      id: `node-${Date.now()}`,
      type,
      position: { x: 100, y: 100 },
      config: {},
      inputHandles: nodeType.inputs,
      outputHandles: nodeType.outputs,
    };
    setWorkflow((prev) => prev ? { ...prev, nodes: [...prev.nodes, newNode] } : null);
  };

  const handleRemoveNode = (nodeId: string) => {
    if (!workflow) return;
    setWorkflow((prev) =>
      prev ? { ...prev, nodes: prev.nodes.filter((n) => n.id !== nodeId), edges: prev.edges.filter((e) => e.sourceNodeId !== nodeId && e.targetNodeId !== nodeId) } : null
    );
    if (selectedNode?.id === nodeId) setSelectedNode(null);
  };

  const handleSave = async () => {
    if (!workflow) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest(`/api/workflows/${workflowId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: workflow.name,
          description: workflow.description,
          nodes: workflow.nodes,
          edges: workflow.edges,
          inputSchema: workflow.inputSchema,
          status: workflow.status,
        }),
      });
      setError(null);
      alert("Workflow salvo com sucesso!");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!workflow) return;
    try {
      await apiRequest(`/api/workflows/${workflowId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "active" }),
      });
      setWorkflow((prev) => prev ? { ...prev, status: "active" } : null);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Não foi possível publicar.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full border-2 border-accent border-t-transparent size-8" />
      </div>
    );
  }

  if (!workflow) {
    return <Alert tone="error">{error || "Workflow não encontrado."}</Alert>;
  }

  return (
    <div className="h-[calc(100vh-280px)] flex flex-col">
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar - Node Palette */}
        <aside className="w-56 bg-surface border-r border-line flex flex-col overflow-y-auto">
          <div className="p-3 border-b border-line">
            <h3 className="text-[13px] font-semibold text-ink">Nodes</h3>
            <p className="text-[11px] text-muted mt-0.5">Arraste para o canvas</p>
          </div>
          <div className="p-3 space-y-2 overflow-y-auto flex-1">
            {NODE_TYPES.map((nodeType) => (
              <button
                key={nodeType.value}
                type="button"
                onClick={() => handleAddNode(nodeType.value)}
                className={cn(
                  "w-full text-left p-2 rounded-[8px] border transition-colors",
                  "hover:bg-surface-2 hover:border-accent/50",
                  "border-line text-[12px]"
                )}
              >
                <div className="flex items-center gap-2">
                  <span className={cn("size-2 rounded", nodeType.color)} />
                  <span className="font-medium">{nodeType.label}</span>
                </div>
                <div className="text-[10px] text-muted mt-0.5 flex flex-wrap gap-1">
                  {nodeType.inputs.map((i) => <span key={i}>↓{i}</span>)}
                  {nodeType.outputs.map((o) => <span key={o}>↑{o}</span>)}
                </div>
              </button>
            ))}
          </div>
        </aside>

        {/* Canvas Area */}
        <div className="flex-1 relative overflow-hidden bg-[linear-gradient(45deg,var(--surface-2)_25%,transparent_25%)] bg-[size:20px_20px]">
          <div
            ref={canvasRef}
            className="absolute inset-0"
            style={{
              transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
              transformOrigin: "0 0",
            }}
          >
            {/* Nodes */}
            {workflow.nodes.map((node) => {
              const nodeType = NODE_TYPES.find((nt) => nt.value === node.type)!;
              const isSelected = selectedNode?.id === node.id;
              return (
                <div
                  key={node.id}
                  className={cn(
                    "absolute p-2 rounded-[10px] border-2 bg-surface shadow-[var(--shadow-2)] transition-all",
                    "min-w-[160px] max-w-[240px]",
                    isSelected ? "border-accent ring-2 ring-accent/30" : "border-line hover:border-accent/50",
                    "select-none"
                  )}
                  style={{
                    left: node.position.x,
                    top: node.position.y,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedNode(node);
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    // Drag logic would go here
                  }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className={cn("size-2.5 rounded", nodeType.color)} />
                    <span className="font-semibold text-[13px]">{nodeType.label}</span>
                    {selectedNode?.id === node.id && (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleRemoveNode(node.id); }}
                        className="ml-auto p-1 text-muted hover:text-danger"
                        aria-label="Remover node"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-muted flex flex-wrap gap-1">
                    {node.inputHandles.map((h) => (
                      <Badge key={h} tone="neutral" className="text-[10px]">↓{h}</Badge>
                    ))}
                    {node.outputHandles.map((h) => (
                      <Badge key={h} tone="accent" className="text-[10px]">↑{h}</Badge>
                    ))}
                  </div>
                  {/* Connection handles would go here */}
                </div>
              );
            })}

            {/* Edges - simplified as lines between nodes */}
            {workflow.edges.map((edge) => {
              const source = workflow.nodes.find((n) => n.id === edge.sourceNodeId);
              const target = workflow.nodes.find((n) => n.id === edge.targetNodeId);
              if (!source || !target) return null;

              // Simplified: just show a line between node centers
              const sx = source.position.x + 80;
              const sy = source.position.y + 40;
              const tx = target.position.x + 80;
              const ty = target.position.y + 40;

              return (
                <svg key={edge.id} className="absolute inset-0 pointer-events-none" style={{ overflow: "visible" }}>
                  <line
                    x1={sx}
                    y1={sy}
                    x2={tx}
                    y2={ty}
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeDasharray="5,5"
                    className="text-muted"
                  />
                  <polygon
                    points={`${tx},${ty} ${tx-8},${ty-4} ${tx-8},${ty+4}`}
                    fill="currentColor"
                    className="text-muted"
                  />
                </svg>
              );
            })}
          </div>

          {/* Canvas Controls */}
          <div className="absolute bottom-4 right-4 flex flex-col gap-2">
            <Button variant="secondary" size="sm" onClick={() => setTransform({ x: 0, y: 0, scale: 1 })}>
              <Minus size={14} /> Reset Zoom
            </Button>
          </div>
        </div>

        {/* Node Properties Panel */}
        {selectedNode && (
          <aside className="w-72 bg-surface border-l border-line flex flex-col">
            <div className="p-3 border-b border-line flex items-center justify-between">
              <h3 className="text-[13px] font-semibold">Propriedades</h3>
              <button onClick={() => setSelectedNode(null)} className="p-1 text-muted hover:text-ink"><X size={14} /></button>
            </div>
            <div className="p-3 space-y-3 overflow-y-auto flex-1">
              <div>
                <label className="text-[11px] font-medium text-muted">ID</label>
                <Input value={selectedNode.id} readOnly className="mt-1" />
              </div>
              <div>
                <label className="text-[11px] font-medium text-muted">Tipo</label>
                <Badge tone="accent" className="mt-1 inline-block">
                  {NODE_TYPES.find((nt) => nt.value === selectedNode.type)?.label}
                </Badge>
              </div>
              <div>
                <label className="text-[11px] font-medium text-muted">Configuração (JSON)</label>
                <Textarea
                  value={JSON.stringify(selectedNode.config, null, 2)}
                  onChange={(e) => {
                    try {
                      const config = JSON.parse(e.target.value);
                      setWorkflow((prev) =>
                        prev ? { ...prev, nodes: prev.nodes.map((n) => (n.id === selectedNode.id ? { ...n, config } : n)) } : null
                      );
                    } catch {
                      // Ignore invalid JSON while typing
                    }
                  }}
                  rows={6}
                  className="mt-1 font-mono text-[11px]"
                />
              </div>
            </div>
          </aside>
        )}

      </div>

      {/* Bottom Toolbar */}
      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <Badge tone={workflow.status === "active" ? "success" : workflow.status === "draft" ? "neutral" : "warning"}>
            {workflow.status === "active" ? "Publicado" : workflow.status === "draft" ? "Rascunho" : "Arquivado"}
          </Badge>
          <Badge tone="neutral">{workflow.estimatedCredits} créditos estimados</Badge>
          <Badge tone="neutral">v{workflow.version}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => window.location.href = `/workflow/${workflowId}/execute`} disabled={workflow.status !== "active"}>
            <Play size={14} /> Executar
          </Button>
          <Button variant="secondary" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Salvar
          </Button>
          {workflow.status !== "active" && (
            <Button onClick={handlePublish}>
              <Settings size={14} /> Publicar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
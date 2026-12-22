"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Coins,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  Save,
  Sparkles,
  Trash2,
  Workflow,
} from "lucide-react";
import { apiRequest, ClientApiError } from "@/lib/api-client";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import type { StudioBlock, StudioMode } from "@/modules/studio/blocks";

/* ------------------------------ tipos da API ------------------------------ */

interface CatalogModel {
  provider: string;
  modelId: string;
  label: string;
  mode: StudioMode;
  note: string;
  supportedBlocks: string[];
  aspectRatios: string[];
  defaultAspectRatio: string;
  duration: { min: number; max: number; default: number } | null;
  negativeStrategy: "param" | "prompt" | "unsupported";
  modelAvailable: boolean;
  available: boolean;
  unavailableReason: string | null;
  verificationNote: string | null;
}

interface UnavailableModel {
  provider: string;
  modelId: string;
  label: string;
  mode: StudioMode;
  reason: string;
}

interface Catalog {
  blocks: StudioBlock[];
  models: CatalogModel[];
  unavailableModels: UnavailableModel[];
}

interface Preview {
  mode: StudioMode;
  provider: string;
  modelId: string;
  modelLabel: string;
  modelAvailable: boolean;
  unavailableReason: string | null;
  verificationNote: string | null;
  blocks: Record<string, unknown>;
  prompt: string;
  negativePrompt: string | null;
  params: Record<string, unknown>;
  warnings: string[];
  usedBlocks: string[];
  ignoredBlocks: string[];
  aspectRatio: string;
  duration: number | null;
  estimatedCredits: number;
  moderation: { allowed: boolean; flags: string[]; severity: string };
}

interface TemplateView {
  id: string;
  name: string;
  description: string | null;
  mode: StudioMode;
  provider: string;
  modelId: string;
  blocks: Record<string, unknown>;
  promptPreview: string;
  usageCount: number;
  modelAvailable: boolean;
  updatedAt: string;
}

interface TaskAsset {
  id: string;
  url: string;
  kind: string;
  mimeType: string;
  width: number | null;
  height: number | null;
}

interface TaskDetail {
  status: string;
  resultAssets?: Array<{ url: string; mimeType: string }> | null;
  estimatedCredits?: number;
  actualCredits?: number | null;
  errorMessage?: string | null;
}

/* ------------------------------ helpers ---------------------------------- */

const MODE_LABELS: Record<StudioMode, string> = { image: "Imagem", video: "Vídeo" };

function defaultsFor(blocks: StudioBlock[], mode: StudioMode): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const block of blocks) {
    if (!block.modes.includes(mode)) continue;
    if (block.kind === "param") out[block.id] = block.defaultValue ?? "";
    else if (block.kind === "multi") out[block.id] = [];
    else out[block.id] = "";
  }
  return out;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function modelKey(model: { provider: string; modelId: string }): string {
  return `${model.provider}::${model.modelId}`;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ClientApiError ? error.message : fallback;
}

/* ------------------------------ blocos ----------------------------------- */

function BlockControl({
  block,
  value,
  onChange,
}: {
  block: StudioBlock;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const id = `studio-block-${block.id}`;

  if (block.kind === "param") {
    if (block.values) {
      return (
        <Field htmlFor={id} label={block.label} hint={block.description}>
          <select
            id={id}
            value={asString(value) || block.defaultValue || ""}
            onChange={(event) => onChange(event.target.value)}
            className="h-10 w-full cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            {block.values.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </Field>
      );
    }

    return (
      <Field htmlFor={id} label={block.label} hint={block.description}>
        <Input
          id={id}
          type="number"
          min={block.min}
          max={block.max}
          value={asString(value) || block.defaultValue || ""}
          onChange={(event) => onChange(event.target.valueAsNumber || "")}
        />
      </Field>
    );
  }

  if (block.kind === "choice") {
    return (
      <Field htmlFor={id} label={block.label} hint={block.description}>
        <select
          id={id}
          value={asString(value)}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-full cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        >
          <option value="">Não definir</option>
          {block.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
    );
  }

  if (block.kind === "multi") {
    const selected = asArray(value);
    const limit = block.maxSelections ?? block.options?.length ?? 0;
    return (
      <Field htmlFor={id} label={block.label} hint={block.description}>
        <div id={id} className="flex flex-wrap gap-1.5">
          {block.options?.map((option) => {
            const active = selected.includes(option.value);
            const disabled = !active && selected.length >= limit;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                onClick={() =>
                  onChange(
                    active
                      ? selected.filter((item) => item !== option.value)
                      : [...selected, option.value],
                  )
                }
                className={cn(
                  "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
                  active
                    ? "border-transparent bg-accent-soft text-accent-hover dark:text-accent"
                    : "border-line bg-surface text-muted hover:bg-surface-2",
                  disabled && "cursor-not-allowed opacity-45",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        {block.maxSelections ? (
          <p className="text-[11px] text-faint">Até {block.maxSelections} opções.</p>
        ) : null}
      </Field>
    );
  }

  return (
    <Field htmlFor={id} label={block.label} hint={block.description}>
      <Textarea
        id={id}
        rows={block.id === "subject" ? 3 : 2}
        maxLength={block.maxLength}
        value={asString(value)}
        placeholder={block.placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

/* ------------------------------ componente ------------------------------- */

export function UniversalStudio() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [mode, setMode] = useState<StudioMode>("image");
  const [selected, setSelected] = useState<string>("");
  const [blocks, setBlocks] = useState<Record<string, unknown>>({});
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [templates, setTemplates] = useState<TemplateView[]>([]);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [status, setStatus] = useState<string>("idle");
  const [results, setResults] = useState<TaskAsset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const loadTemplates = useCallback(async () => {
    try {
      const response = await apiRequest<{ templates: TemplateView[]; total: number }>(
        "/api/studio/templates?limit=50",
      );
      if (mounted.current) setTemplates(response.templates);
    } catch {
      /* a lista é secundária; erros de leitura aparecem no painel de preview */
    }
  }, []);

  useEffect(() => {
    let active = true;
    void apiRequest<Catalog>("/api/studio/catalog")
      .then((response) => {
        if (!active) return;
        setCatalog(response);
        const firstImage = response.models.find((m) => m.mode === "image" && m.modelAvailable);
        const first = firstImage ?? response.models.find((m) => m.mode === "image");
        setMode("image");
        setSelected(first ? modelKey(first) : "");
        setBlocks(defaultsFor(response.blocks, "image"));
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, "Não foi possível carregar o catálogo do Studio."));
      });
    void loadTemplates();
    return () => {
      active = false;
    };
  }, [loadTemplates]);

  const modeModels = useMemo(
    () => (catalog?.models ?? []).filter((model) => model.mode === mode),
    [catalog, mode],
  );

  const selectedModel = useMemo(
    () => modeModels.find((model) => modelKey(model) === selected) ?? null,
    [modeModels, selected],
  );

  const modeBlocks = useMemo(
    () => (catalog?.blocks ?? []).filter((block) => block.modes.includes(mode)),
    [catalog, mode],
  );

  const changeMode = useCallback(
    (next: StudioMode) => {
      if (!catalog) return;
      const candidates = catalog.models.filter((model) => model.mode === next);
      const chosen = candidates.find((model) => model.modelAvailable) ?? candidates[0];
      setMode(next);
      setSelected(chosen ? modelKey(chosen) : "");
      setBlocks(defaultsFor(catalog.blocks, next));
      setActiveTemplateId(null);
      setPreview(null);
      setResults([]);
      setStatus("idle");
      setError(null);
      setNotice(null);
    },
    [catalog],
  );

  const payloadKey = JSON.stringify({ mode, selected, blocks });

  useEffect(() => {
    if (!catalog || !selected) return;

    const [provider, modelId] = selected.split("::");
    if (!provider || !modelId) return;

    let active = true;
    setPreviewLoading(true);
    setPreviewError(null);

    const timer = setTimeout(() => {
      void apiRequest<{ preview: Preview }>("/api/studio/preview", {
        method: "POST",
        body: JSON.stringify({ mode, provider, modelId, blocks }),
      })
        .then((response) => {
          if (active) setPreview(response.preview);
        })
        .catch((err) => {
          if (active) {
            setPreview(null);
            setPreviewError(errorMessage(err, "Não foi possível montar o preview."));
          }
        })
        .finally(() => {
          if (active) setPreviewLoading(false);
        });
    }, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payloadKey, catalog]);

  const setBlock = (id: string, value: unknown) => {
    setBlocks((current) => ({ ...current, [id]: value }));
    setNotice(null);
  };

  const applyTemplate = (template: TemplateView) => {
    setMode(template.mode);
    setSelected(`${template.provider}::${template.modelId}`);
    setBlocks({ ...defaultsFor(catalog?.blocks ?? [], template.mode), ...template.blocks });
    setTemplateName(template.name);
    setTemplateDescription(template.description ?? "");
    setActiveTemplateId(template.id);
    setNotice(`Template "${template.name}" carregado.`);
    setResults([]);
    setStatus("idle");
  };

  const buildPayload = () => {
    const [provider, modelId] = selected.split("::");
    return { mode, provider, modelId, blocks };
  };

  async function saveTemplate(update: boolean) {
    const [provider, modelId] = selected.split("::");
    if (!provider || !modelId) return;
    if (!templateName.trim()) {
      setError("Informe um nome para salvar o template.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (update && activeTemplateId) {
        const response = await apiRequest<{ template: TemplateView }>(
          `/api/studio/templates/${activeTemplateId}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              name: templateName,
              description: templateDescription || null,
              mode,
              provider,
              modelId,
              blocks,
            }),
          },
        );
        setActiveTemplateId(response.template.id);
        setNotice("Template atualizado.");
      } else {
        const response = await apiRequest<{ template: TemplateView }>("/api/studio/templates", {
          method: "POST",
          body: JSON.stringify({
            name: templateName,
            description: templateDescription || null,
            mode,
            provider,
            modelId,
            blocks,
          }),
        });
        setActiveTemplateId(response.template.id);
        setNotice("Template salvo.");
      }
      await loadTemplates();
    } catch (err) {
      setError(errorMessage(err, "Não foi possível salvar o template."));
    } finally {
      if (mounted.current) setSaving(false);
    }
  }

  async function removeTemplate(template: TemplateView) {
    if (!window.confirm(`Excluir o template "${template.name}"?`)) return;
    try {
      await apiRequest(`/api/studio/templates/${template.id}`, { method: "DELETE" });
      if (activeTemplateId === template.id) setActiveTemplateId(null);
      setNotice("Template excluído.");
      await loadTemplates();
    } catch (err) {
      setError(errorMessage(err, "Não foi possível excluir o template."));
    }
  }

  const pollTask = useCallback(async (taskId: string) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      if (!mounted.current) return;

      const response = await apiRequest<{ task: TaskDetail }>(`/api/ai/tasks/${taskId}`);
      const task = response.task;

      if (task.status === "succeeded") {
        const assets = await apiRequest<{ assets: TaskAsset[] }>(
          `/api/ai/assets?taskId=${taskId}&limit=20`,
        );
        if (!mounted.current) return;
        setResults(assets.assets);
        setStatus("succeeded");
        return;
      }
      if (task.status === "failed" || task.status === "canceled") {
        setStatus("failed");
        setError(task.errorMessage ?? "A geração falhou no provedor.");
        return;
      }
      setStatus(task.status);
    }
    if (mounted.current) {
      setStatus("failed");
      setError("Tempo esgotado aguardando o provedor. Consulte a tarefa no Studio.");
    }
  }, []);

  async function generate() {
    const [provider, modelId] = selected.split("::");
    if (!provider || !modelId) return;

    setGenerating(true);
    setError(null);
    setNotice(null);
    setResults([]);
    setStatus("queued");
    try {
      const response = await apiRequest<{ taskId: string; estimatedCredits: number }>(
        "/api/studio/generate",
        {
          method: "POST",
          body: JSON.stringify({
            ...buildPayload(),
            templateId: activeTemplateId ?? undefined,
          }),
        },
      );
      if (activeTemplateId) void loadTemplates();
      setNotice(`Tarefa criada (${response.estimatedCredits} créditos reservados).`);
      await pollTask(response.taskId);
    } catch (err) {
      setStatus("idle");
      setError(errorMessage(err, "Não foi possível iniciar a geração."));
    } finally {
      if (mounted.current) setGenerating(false);
    }
  }

  const busy = generating || status === "queued" || status === "running" || status === "pending";

  return (
    <div className="space-y-5">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <Card>
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-[10px] border border-line bg-surface-2 p-0.5">
              {(["image", "video"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => changeMode(item)}
                  aria-pressed={mode === item}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition-colors",
                    mode === item
                      ? "bg-surface text-ink shadow-[var(--shadow-1)]"
                      : "text-muted hover:text-ink",
                  )}
                >
                  {item === "image" ? <ImageIcon size={15} /> : <Film size={15} />}
                  {MODE_LABELS[item]}
                </button>
              ))}
            </div>

            <div className="min-w-[240px] flex-1">
              <label htmlFor="studio-model" className="sr-only">
                Modelo
              </label>
              <select
                id="studio-model"
                value={selected}
                onChange={(event) => {
                  setSelected(event.target.value);
                  setActiveTemplateId(null);
                  setNotice(null);
                }}
                className="h-10 w-full cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
              >
                {modeModels.map((model) => (
                  <option
                    key={modelKey(model)}
                    value={modelKey(model)}
                    disabled={!model.modelAvailable}
                  >
                    {model.label}
                    {model.modelAvailable ? "" : " (indisponível)"}
                  </option>
                ))}
              </select>
            </div>

            <Badge tone="neutral">
              <Coins size={12} />
              {preview ? `${preview.estimatedCredits} créditos` : "—"}
            </Badge>
          </div>

          {selectedModel ? (
            <div className="flex flex-wrap gap-2 text-[12px] text-muted">
              <Badge tone="accent">{selectedModel.label}</Badge>
              <span>{selectedModel.note}</span>
              {selectedModel.verificationNote ? (
                <span className="text-warning">⚠ {selectedModel.verificationNote}</span>
              ) : null}
            </div>
          ) : null}
        </CardBody>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <Card>
          <CardHeader
            title="Blocos"
            description={`${modeBlocks.length} blocos disponíveis neste modo. Tudo o que aparece aqui alimenta o prompt ou os parâmetros.`}
          />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            {modeBlocks.map((block) => (
              <BlockControl
                key={block.id}
                block={block}
                value={blocks[block.id]}
                onChange={(value) => setBlock(block.id, value)}
              />
            ))}
          </CardBody>
          <CardFooter className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12px] text-muted">
              Preview atualizado automaticamente. O servidor valida e normaliza tudo antes de gerar.
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setBlocks(defaultsFor(catalog?.blocks ?? [], mode));
                  setNotice("Blocos limpos.");
                }}
                disabled={busy}
              >
                Limpar
              </Button>
              <Button type="button" onClick={() => void generate()} disabled={busy || !selected}>
                {busy ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
                {busy ? "Gerando…" : "Gerar"}
              </Button>
            </div>
          </CardFooter>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Preview do prompt"
              description="Gerado pelo adaptador do modelo selecionado."
              action={
                previewLoading ? <Loader2 size={16} className="animate-spin text-muted" /> : null
              }
            />
            <CardBody className="space-y-3">
              {previewError ? <Alert tone="error">{previewError}</Alert> : null}

              <div>
                <p className="mb-1 text-[11px] font-medium tracking-wide text-faint uppercase">
                  Prompt
                </p>
                <pre className="max-h-44 overflow-auto whitespace-pre-wrap break-words rounded-[10px] border border-line bg-surface-2 p-3 text-[12px] leading-5 text-ink">
                  {preview?.prompt || "Preencha os blocos para montar o prompt."}
                </pre>
              </div>

              {preview?.negativePrompt ? (
                <div>
                  <p className="mb-1 text-[11px] font-medium tracking-wide text-faint uppercase">
                    Negative prompt
                  </p>
                  <pre className="whitespace-pre-wrap break-words rounded-[10px] border border-line bg-surface-2 p-3 text-[12px] leading-5 text-ink">
                    {preview.negativePrompt}
                  </pre>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="rounded-[8px] border border-line px-2.5 py-2">
                  <span className="text-faint">Proporção</span>
                  <p className="font-medium">{preview?.aspectRatio ?? "—"}</p>
                </div>
                <div className="rounded-[8px] border border-line px-2.5 py-2">
                  <span className="text-faint">Duração</span>
                  <p className="font-medium">{preview?.duration ? `${preview.duration}s` : "—"}</p>
                </div>
              </div>

              {preview && preview.usedBlocks.length > 0 ? (
                <p className="text-[12px] text-muted">
                  Blocos usados: {preview.usedBlocks.length}. Ignorados pelo modelo:{" "}
                  {preview.ignoredBlocks.length}.
                </p>
              ) : null}

              {preview?.warnings.map((warning) => (
                <Alert key={warning} tone="info">
                  {warning}
                </Alert>
              ))}

              {preview && !preview.moderation.allowed ? (
                <Alert tone="error" title="Moderação">
                  Prompt bloqueado: {preview.moderation.flags.join(", ")}.
                </Alert>
              ) : null}

              {preview?.verificationNote ? (
                <Alert tone="info" title="Endpoint não validado">
                  {preview.verificationNote}
                </Alert>
              ) : null}
            </CardBody>
            <CardFooter className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
                <Coins size={14} />
                {preview ? `${preview.estimatedCredits} créditos estimados` : "Sem estimativa"}
              </span>
              <span title="Disponível na Fase 7">
                <Button type="button" variant="secondary" disabled>
                  <Workflow size={15} />
                  Enviar ao workflow
                </Button>
              </span>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader
              title="Templates"
              description="Salve a configuração e reutilize depois."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void saveTemplate(false)}
                  disabled={saving || !selected}
                >
                  {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  Salvar
                </Button>
              }
            />
            <CardBody className="space-y-3">
              <Field htmlFor="template-name" label="Nome do template">
                <Input
                  id="template-name"
                  value={templateName}
                  maxLength={80}
                  placeholder="Ex.: Retrato editorial quente"
                  onChange={(event) => setTemplateName(event.target.value)}
                />
              </Field>
              <Field htmlFor="template-description" label="Descrição (opcional)">
                <Input
                  id="template-description"
                  value={templateDescription}
                  maxLength={300}
                  onChange={(event) => setTemplateDescription(event.target.value)}
                />
              </Field>

              {activeTemplateId ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => void saveTemplate(true)}
                  disabled={saving}
                >
                  Atualizar template selecionado
                </Button>
              ) : null}

              {templates.length === 0 ? (
                <p className="text-[12px] text-muted">Nenhum template salvo ainda.</p>
              ) : (
                <ul className="space-y-1.5">
                  {templates.map((template) => (
                    <li
                      key={template.id}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-[9px] border px-2.5 py-2",
                        activeTemplateId === template.id
                          ? "border-accent/40 bg-accent-soft/50"
                          : "border-line",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => applyTemplate(template)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-[13px] font-medium">{template.name}</p>
                        <p className="truncate text-[11px] text-faint">
                          {MODE_LABELS[template.mode]} · {template.modelId.split("/").pop()} ·{" "}
                          {template.usageCount} uso(s)
                          {template.modelAvailable ? "" : " · modelo inativo"}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeTemplate(template)}
                        aria-label={`Excluir template ${template.name}`}
                        className="rounded-[7px] p-1.5 text-faint transition-colors hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Resultado" description="A geração roda no worker; o custo real é ajustado depois." />
            <CardBody className="space-y-3">
              {busy ? (
                <p className="inline-flex items-center gap-2 text-[13px] text-muted">
                  <Loader2 size={15} className="animate-spin" />
                  {status === "queued" || status === "pending"
                    ? "Na fila do provedor…"
                    : "Gerando…"}
                </p>
              ) : null}

              {!busy && status === "idle" && results.length === 0 ? (
                <p className="text-[12px] text-muted">Nenhuma geração nesta sessão.</p>
              ) : null}

              {results.map((asset) => (
                <div key={asset.id} className="overflow-hidden rounded-[10px] border border-line">
                  {asset.kind === "video" ? (
                    <video src={asset.url} controls className="w-full" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={asset.url} alt="Resultado da geração" className="w-full" />
                  )}
                  <div className="flex items-center justify-between gap-2 border-t border-line px-2.5 py-2">
                    <a
                      href={asset.url}
                      download
                      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent hover:underline"
                    >
                      <Download size={14} />
                      Baixar
                    </a>
                    {asset.kind === "image" ? (
                      <a
                        href={`/studio/editor?asset=${asset.id}`}
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink"
                      >
                        <ExternalLink size={14} />
                        Abrir no editor
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>

      {catalog && catalog.unavailableModels.length > 0 ? (
        <Card>
          <CardHeader
            title="Modelos fora do Studio Universal"
            description="Eles existem no catálogo de IA, mas não são selecionáveis aqui. O motivo é explícito."
          />
          <CardBody className="space-y-2">
            {catalog.unavailableModels.map((model) => (
              <div
                key={`${model.provider}:${model.modelId}`}
                className="rounded-[9px] border border-line px-3 py-2"
              >
                <p className="text-[13px] font-medium">
                  {model.label}{" "}
                  <span className="font-normal text-faint">
                    ({MODE_LABELS[model.mode]})
                  </span>
                </p>
                <p className="text-[12px] leading-5 text-muted">{model.reason}</p>
              </div>
            ))}
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}

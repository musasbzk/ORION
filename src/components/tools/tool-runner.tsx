"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Coins, Download, Loader2, RefreshCw } from "lucide-react";
import { apiRequest, ClientApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/cn";
import { isUploadField, type ToolDefinition, type ToolField } from "@/modules/tools/catalog";
import { UploadField, type UploadedAsset } from "./upload-field";

type ToolValue = string | number | boolean | null;

interface CatalogEntry {
  definition: ToolDefinition;
  modelAvailable: boolean;
  available: boolean;
  unavailableReason?: string;
  verificationNote: string | null;
}

interface TaskAsset {
  url: string;
  mimeType: string;
  width?: number;
  height?: number;
  durationSeconds?: number;
}

interface TaskDetail {
  status: string;
  resultAssets?: TaskAsset[] | null;
  estimatedCredits?: number;
  creditsCost?: number;
  errorMessage?: string | null;
}

function initialValues(fields: ToolField[]): Record<string, ToolValue> {
  const values: Record<string, ToolValue> = {};
  for (const field of fields) {
    if (isUploadField(field)) continue;
    values[field.key] = field.defaultValue ?? (field.type === "checkbox" ? false : "");
  }
  return values;
}

function ToolFieldControl({
  field,
  value,
  onChange,
}: {
  field: ToolField;
  value: ToolValue;
  onChange: (value: ToolValue) => void;
}) {
  const id = `tool-field-${field.key}`;

  if (field.type === "slider") {
    const current = typeof value === "number" ? value : Number(value) || Number(field.defaultValue) || 1;
    return (
      <Field htmlFor={id} label={field.label} hint={field.hint}>
        <div className="flex items-center gap-3">
          <input
            id={id}
            type="range"
            min={field.min ?? 0}
            max={field.max ?? 1}
            step={field.step ?? 0.1}
            value={current}
            onChange={(event) => onChange(Number(event.target.value))}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-surface-2 accent-accent"
          />
          <span className="w-10 text-right text-[13px] tabular-nums text-muted">{current}</span>
        </div>
      </Field>
    );
  }

  if (field.type === "checkbox") {
    return (
      <label htmlFor={id} className="flex cursor-pointer items-center gap-2.5 text-[13px]">
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          className="size-4 cursor-pointer accent-accent"
        />
        <span>{field.label}</span>
      </label>
    );
  }

  if (field.type === "select") {
    return (
      <Field htmlFor={id} label={field.label} hint={field.hint}>
        <select
          id={id}
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-full cursor-pointer rounded-[10px] border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        >
          {field.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
    );
  }

  if (field.type === "textarea") {
    return (
      <Field htmlFor={id} label={field.label} hint={field.hint}>
        <Textarea
          id={id}
          value={String(value ?? "")}
          placeholder={field.placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      </Field>
    );
  }

  return (
    <Field htmlFor={id} label={field.label} hint={field.hint}>
      <Input
        id={id}
        type={field.type === "number" ? "number" : "text"}
        value={String(value ?? "")}
        placeholder={field.placeholder}
        min={field.min}
        max={field.max}
        step={field.step}
        onChange={(event) =>
          onChange(field.type === "number" ? event.target.valueAsNumber || "" : event.target.value)
        }
      />
    </Field>
  );
}

export function ToolRunner({ definition }: { definition: ToolDefinition }) {
  const [catalogEntry, setCatalogEntry] = useState<CatalogEntry | null>(null);
  const [values, setValues] = useState<Record<string, ToolValue>>(() => initialValues(definition.fields));
  const [uploads, setUploads] = useState<Record<string, UploadedAsset | null>>({});
  const [estimate, setEstimate] = useState<number | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string>("idle");
  const [results, setResults] = useState<TaskAsset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void apiRequest<{ tools: CatalogEntry[] }>("/api/tools")
      .then((response) => {
        if (!active) return;
        const entry = response.tools.find((item) => item.definition.id === definition.id);
        if (entry) setCatalogEntry(entry);
      })
      .catch(() => {
        /* a disponibilidade é revalidada no servidor ao executar */
      });
    return () => {
      active = false;
    };
  }, [definition.id]);

  const videoDuration = useMemo(() => {
    for (const field of definition.fields) {
      if (field.type === "video" && uploads[field.key]?.durationSeconds) {
        return uploads[field.key]?.durationSeconds ?? undefined;
      }
    }
    return undefined;
  }, [definition.fields, uploads]);

  const payloadValues = useMemo(() => {
    const payload: Record<string, ToolValue> = { ...values };
    for (const field of definition.fields) {
      if (!isUploadField(field)) continue;
      const asset = uploads[field.key];
      if (asset) payload[field.key] = asset.id;
    }
    return payload;
  }, [definition.fields, uploads, values]);

  const payloadKey = JSON.stringify(payloadValues);

  useEffect(() => {
    const hasInput = Object.values(values).some((value) => value !== "" && value !== null);
    if (!hasInput) {
      setEstimate(null);
      return;
    }

    let active = true;
    setEstimating(true);
    const timer = setTimeout(() => {
      void apiRequest<{ estimatedCredits: number }>(`/api/tools/${definition.id}/estimate`, {
        method: "POST",
        body: JSON.stringify({
          values: JSON.parse(payloadKey) as Record<string, ToolValue>,
          ...(videoDuration ? { durationSeconds: videoDuration } : {}),
        }),
      })
        .then((response) => {
          if (active) setEstimate(response.estimatedCredits);
        })
        .catch(() => {
          if (active) setEstimate(null);
        })
        .finally(() => {
          if (active) setEstimating(false);
        });
    }, 500);

    return () => {
      active = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payloadKey, videoDuration, definition.id, JSON.stringify(values)]);

  const unavailable = catalogEntry ? !catalogEntry.available : false;

  const pollTask = useCallback(async (taskId: string) => {
    for (let attempt = 0; attempt < 80; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      if (!mounted.current) return;

      const response = await apiRequest<{ task: TaskDetail }>(`/api/ai/tasks/${taskId}`);
      const task = response.task;

      if (task.status === "succeeded") {
        setResults(task.resultAssets ?? []);
        setStatus("succeeded");
        return;
      }
      if (task.status === "failed" || task.status === "canceled") {
        setStatus("failed");
        setError(task.errorMessage ?? "A execução falhou no provedor.");
        return;
      }
      setStatus(task.status);
    }
    setStatus("failed");
    setError("Tempo limite excedido ao aguardar o provedor.");
  }, []);

  async function handleRun() {
    setError(null);
    setResults([]);
    setRunning(true);
    setStatus("queued");

    try {
      const response = await apiRequest<{ task: { id: string; estimatedCredits: number } }>(
        `/api/tools/${definition.id}/run`,
        { method: "POST", body: JSON.stringify({ values: payloadValues }) },
      );
      if (mounted.current) setStatus("running");
      await pollTask(response.task.id);
    } catch (err) {
      setStatus("failed");
      setError(
        err instanceof ClientApiError ? err.message : "Não foi possível executar a ferramenta.",
      );
    } finally {
      if (mounted.current) setRunning(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <Card>
        <CardHeader title="Configuração" description={definition.summary} />
        <CardBody className="space-y-4">
          {catalogEntry?.verificationNote ? (
            <Alert tone="info" title="Endpoint ainda não validado">
              {catalogEntry.verificationNote}
            </Alert>
          ) : null}

          {unavailable ? (
            <Alert tone="error" title="Ferramenta indisponível">
              {catalogEntry?.unavailableReason ?? "Indisponível no momento."}
            </Alert>
          ) : null}

          {definition.fields.map((field) => {
            if (isUploadField(field)) {
              return (
                <div key={field.key} className="space-y-1.5">
                  <p className="text-[13px] font-medium">
                    {field.label}
                    {field.required ? <span className="text-danger"> *</span> : null}
                  </p>
                  <UploadField
                    id={`tool-upload-${field.key}`}
                    field={field}
                    value={uploads[field.key] ?? null}
                    disabled={running}
                    onError={setError}
                    onChange={(asset) =>
                      setUploads((previous) => ({ ...previous, [field.key]: asset }))
                    }
                  />
                </div>
              );
            }

            return (
              <ToolFieldControl
                key={field.key}
                field={field}
                value={values[field.key] ?? null}
                onChange={(value) => setValues((previous) => ({ ...previous, [field.key]: value }))}
              />
            );
          })}
        </CardBody>

        <CardFooter className="flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-[13px] text-muted">
            <Coins size={15} aria-hidden />
            {estimating ? (
              <span className="flex items-center gap-1.5">
                <Loader2 size={13} className="animate-spin" aria-hidden /> Calculando…
              </span>
            ) : estimate !== null ? (
              <span>
                <strong className="font-semibold text-ink">{estimate}</strong> créditos
              </span>
            ) : (
              <span>Custo sob consulta</span>
            )}
          </div>
          <Button
            onClick={() => void handleRun()}
            loading={running}
            disabled={unavailable || running}
            className="sm:ml-auto"
          >
            {running ? "Executando…" : "Executar"}
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader
          title="Resultado"
          description={definition.pricing.note}
          action={<Badge tone="neutral">{definition.pricing.unit.replaceAll("_", " ")}</Badge>}
        />
        <CardBody className="space-y-4">
          {error ? <Alert tone="error" title="Erro">{error}</Alert> : null}

          {status !== "idle" && status !== "succeeded" && status !== "failed" ? (
            <div className="flex items-center gap-2 text-[13px] text-muted">
              <Loader2 size={15} className="animate-spin" aria-hidden />
              {status === "queued" ? "Na fila…" : "Processando no provedor…"}
            </div>
          ) : null}

          {status === "succeeded" && results.length === 0 ? (
            <Alert tone="info" title="Tarefa concluída">
              O provedor não retornou arquivos. Verifique o histórico de tarefas.
            </Alert>
          ) : null}

          {results.length > 0 ? (
            <ul className="space-y-3">
              {results.map((result, index) => (
                <li key={`${result.url}-${index}`} className="space-y-2">
                  {result.mimeType.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={result.url}
                      alt={`Resultado ${index + 1}`}
                      className="w-full rounded-[10px] border border-line"
                    />
                  ) : result.mimeType.startsWith("video/") ? (
                    <video src={result.url} controls className="w-full rounded-[10px] border border-line" />
                  ) : result.mimeType.startsWith("audio/") ? (
                    <audio src={result.url} controls className="w-full" />
                  ) : null}
                  <a
                    href={result.url}
                    target="_blank"
                    rel="noreferrer"
                    download
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-hover hover:underline"
                  >
                    <Download size={14} aria-hidden /> Baixar
                  </a>
                </li>
              ))}
            </ul>
          ) : null}

          {status === "idle" && results.length === 0 ? (
            <div className={cn("flex flex-col items-center justify-center gap-2 py-14 text-center text-muted")}>
              <CheckCircle2 size={26} aria-hidden className="opacity-40" />
              <p className="text-[13px]">Preencha os campos e execute para ver o resultado.</p>
              <p className="text-[12px]">O custo em créditos é calculado no servidor antes da execução.</p>
            </div>
          ) : null}

          {status === "failed" && !error ? (
            <Alert tone="error" title="Falha">
              <span className="flex items-center gap-2">
                A execução falhou. <RefreshCw size={13} aria-hidden /> Tente novamente.
              </span>
            </Alert>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Crop,
  FlipHorizontal2,
  FlipVertical2,
  History,
  Loader2,
  Maximize2,
  RotateCcw,
  RotateCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import { apiRequest, apiUpload, ClientApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { UploadField, type UploadedAsset } from "@/components/tools/upload-field";
import type { ToolField } from "@/modules/tools/catalog";

interface EditorOperation {
  id: string;
  type: string;
  params: Record<string, number | string>;
  assetId?: string | null;
  taskId?: string | null;
  createdAt: string;
}

interface EditorSessionPayload {
  id: string;
  name: string;
  status: string;
  operations: EditorOperation[];
}

const IMAGE_FIELD: ToolField & { type: "image" } = {
  key: "image",
  label: "Imagem",
  type: "image",
  required: true,
  maxSizeMb: 10,
  hint: "PNG, JPG, WebP ou GIF até 10 MB.",
};

const DEFAULT_ADJUST = { brightness: 1, contrast: 1, saturation: 1, blur: 0, grayscale: 0, sepia: 0 };

function labelFor(op: EditorOperation): string {
  switch (op.type) {
    case "crop":
      return `Cortar (${Math.round(Number(op.params.width) * 100)}% × ${Math.round(Number(op.params.height) * 100)}%)`;
    case "rotate":
      return `Girar ${op.params.degrees}°`;
    case "flip":
      return op.params.axis === "horizontal" ? "Espelhar na horizontal" : "Espelhar na vertical";
    case "resize":
      return `Redimensionar para ${op.params.width}×${op.params.height}`;
    case "adjust": {
      const parts = Object.entries(op.params)
        .filter(([, value]) => value !== "" && value !== null)
        .map(([key, value]) => `${key} ${value}`);
      return `Ajustes (${parts.join(", ")})`;
    }
    case "upscale":
      return `Upscale por IA ${op.params.factor}×`;
    default:
      return op.type;
  }
}

/** Aplica uma operação determinística em um canvas. */
function applyOperation(input: HTMLCanvasElement, op: EditorOperation): HTMLCanvasElement {
  const width = input.width;
  const height = input.height;
  const output = document.createElement("canvas");
  const ctx = output.getContext("2d");
  if (!ctx) return input;

  if (op.type === "crop") {
    const x = Math.round(Number(op.params.x) * width);
    const y = Math.round(Number(op.params.y) * height);
    const w = Math.max(1, Math.round(Number(op.params.width) * width));
    const h = Math.max(1, Math.round(Number(op.params.height) * height));
    output.width = w;
    output.height = h;
    ctx.drawImage(input, x, y, w, h, 0, 0, w, h);
    return output;
  }

  if (op.type === "rotate") {
    const degrees = Number(op.params.degrees);
    const radians = (degrees * Math.PI) / 180;
    const swapped = Math.abs(degrees) === 90 || Math.abs(degrees) === 270;
    output.width = swapped ? height : width;
    output.height = swapped ? width : height;
    ctx.translate(output.width / 2, output.height / 2);
    ctx.rotate(radians);
    ctx.drawImage(input, -width / 2, -height / 2);
    return output;
  }

  if (op.type === "flip") {
    output.width = width;
    output.height = height;
    if (op.params.axis === "horizontal") {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(0, height);
      ctx.scale(1, -1);
    }
    ctx.drawImage(input, 0, 0);
    return output;
  }

  if (op.type === "resize") {
    output.width = Number(op.params.width);
    output.height = Number(op.params.height);
    ctx.drawImage(input, 0, 0, output.width, output.height);
    return output;
  }

  if (op.type === "adjust") {
    output.width = width;
    output.height = height;
    const filters: string[] = [];
    if (op.params.brightness !== undefined) filters.push(`brightness(${op.params.brightness})`);
    if (op.params.contrast !== undefined) filters.push(`contrast(${op.params.contrast})`);
    if (op.params.saturation !== undefined) filters.push(`saturate(${op.params.saturation})`);
    if (op.params.blur !== undefined) filters.push(`blur(${op.params.blur}px)`);
    if (op.params.grayscale !== undefined) filters.push(`grayscale(${op.params.grayscale})`);
    if (op.params.sepia !== undefined) filters.push(`sepia(${op.params.sepia})`);
    ctx.filter = filters.join(" ") || "none";
    ctx.drawImage(input, 0, 0);
    return output;
  }

  // Operações de IA não são recalculadas no canvas.
  return input;
}

function renderChain(source: HTMLImageElement, operations: EditorOperation[]): HTMLCanvasElement {
  let canvas = document.createElement("canvas");
  canvas.width = source.naturalWidth || 1;
  canvas.height = source.naturalHeight || 1;
  const ctx = canvas.getContext("2d");
  ctx?.drawImage(source, 0, 0);

  for (const operation of operations) {
    if (operation.type === "upscale") continue;
    canvas = applyOperation(canvas, operation);
  }
  return canvas;
}

export function ImageEditor({ initialAsset = null }: { initialAsset?: UploadedAsset | null }) {
  const [source, setSource] = useState<UploadedAsset | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [operations, setOperations] = useState<EditorOperation[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedAsset, setSavedAsset] = useState<UploadedAsset | null>(null);
  const [upscaleResult, setUpscaleResult] = useState<UploadedAsset | null>(null);
  const [compare, setCompare] = useState(false);

  const [crop, setCrop] = useState({ x: 0, y: 0, width: 100, height: 100 });
  const [resize, setResize] = useState({ width: 0, height: 0 });
  const [adjust, setAdjust] = useState(DEFAULT_ADJUST);

  const imageRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updatePreview = useCallback((image: HTMLImageElement, ops: EditorOperation[]) => {
    const canvas = renderChain(image, ops);
    canvasRef.current = canvas;
    setDimensions({ width: canvas.width, height: canvas.height });

    canvas.toBlob((blob) => {
      if (!blob) return;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      const url = URL.createObjectURL(blob);
      previewUrlRef.current = url;
      setPreviewUrl(url);
    }, "image/png");
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  // Persiste a cadeia de operações (validação no servidor).
  useEffect(() => {
    if (!sessionId) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);

    saveTimer.current = setTimeout(() => {
      void apiRequest<{ session: EditorSessionPayload }>(`/api/editor/sessions/${sessionId}`, {
        method: "PATCH",
        body: JSON.stringify({ operations }),
      })
        .then(() => setNotice("Histórico salvo."))
        .catch((err) => {
          setError(
            err instanceof ClientApiError ? err.message : "Não foi possível salvar o histórico.",
          );
        });
    }, 600);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [operations, sessionId]);

  async function handleSourceChange(asset: UploadedAsset | null) {
    setError(null);
    setNotice(null);
    setOperations([]);
    setSavedAsset(null);
    setUpscaleResult(null);
    setSessionId(null);
    setSource(asset);
    setPreviewUrl(null);
    setDimensions(null);
    setResize({ width: 0, height: 0 });

    if (!asset) {
      imageRef.current = null;
      return;
    }

    setBusy("Carregando imagem…");
    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("Falha ao carregar a imagem."));
        element.crossOrigin = "same-origin";
        element.src = asset.url;
      });
      imageRef.current = image;
      updatePreview(image, []);
      setResize({ width: image.naturalWidth, height: image.naturalHeight });

      const created = await apiRequest<{ session: EditorSessionPayload }>("/api/editor/sessions", {
        method: "POST",
        body: JSON.stringify({ sourceAssetId: asset.id, name: "Edição de imagem" }),
      });
      setSessionId(created.session.id);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Não foi possível abrir o editor.");
    } finally {
      setBusy(null);
    }
  }

  // Abre direto um asset vindo do Studio (`/studio/editor?asset=<id>`).
  const initialApplied = useRef(false);
  useEffect(() => {
    if (initialApplied.current || !initialAsset) return;
    initialApplied.current = true;
    void handleSourceChange(initialAsset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAsset]);

  function pushOperation(type: string, params: EditorOperation["params"]) {
    const op: EditorOperation = {
      id: crypto.randomUUID(),
      type,
      params,
      createdAt: new Date().toISOString(),
    };
    const next = [...operations, op];
    setOperations(next);
    if (imageRef.current) updatePreview(imageRef.current, next);
    setSavedAsset(null);
    setNotice(null);
  }

  function removeOperation(id: string) {
    const next = operations.filter((op) => op.id !== id);
    setOperations(next);
    if (imageRef.current) updatePreview(imageRef.current, next);
    setSavedAsset(null);
  }

  function rotate(degrees: number) {
    pushOperation("rotate", { degrees });
  }

  const applyCrop = () => {
    const { x, y, width, height } = crop;
    if (width <= 0 || height <= 0 || x < 0 || y < 0 || x + width > 100 || y + height > 100) {
      setError("Crop inválido: mantenha os valores entre 0 e 100% e dentro da imagem.");
      return;
    }
    setError(null);
    pushOperation("crop", {
      x: x / 100,
      y: y / 100,
      width: width / 100,
      height: height / 100,
    });
  };

  const applyResize = () => {
    if (resize.width < 16 || resize.height < 16 || resize.width > 8192 || resize.height > 8192) {
      setError("Redimensionar: use dimensões entre 16 e 8192 px.");
      return;
    }
    setError(null);
    pushOperation("resize", { width: Math.round(resize.width), height: Math.round(resize.height) });
  };

  const applyAdjust = () => {
    setError(null);
    pushOperation("adjust", { ...adjust });
  };

  async function handleSave() {
    const canvas = canvasRef.current;
    if (!canvas || !sessionId) return;

    setBusy("Salvando resultado…");
    setError(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Falha ao renderizar o PNG.");

      const form = new FormData();
      form.append("file", new File([blob], "editor.png", { type: "image/png" }));
      form.append("kind", "image");
      form.append("origin", "editor");
      form.append("width", String(canvas.width));
      form.append("height", String(canvas.height));

      const uploaded = await apiUpload<{ asset: UploadedAsset }>("/api/uploads", form);
      await apiRequest(`/api/editor/sessions/${sessionId}/attach`, {
        method: "POST",
        body: JSON.stringify({ assetId: uploaded.asset.id }),
      });

      setSavedAsset(uploaded.asset);
      setNotice("Resultado salvo como ativo da organização.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Não foi possível salvar o resultado.");
    } finally {
      setBusy(null);
    }
  }

  async function handleUpscale() {
    if (!savedAsset) {
      setError("Salve a versão atual antes de aplicar o upscale por IA.");
      return;
    }

    setBusy("Executando upscale por IA…");
    setError(null);
    setNotice(null);
    try {
      const created = await apiRequest<{ task: { id: string } }>("/api/tools/upscale-image/run", {
        method: "POST",
        body: JSON.stringify({ values: { imageUrl: savedAsset.id, scale: 2 } }),
      });

      for (let attempt = 0; attempt < 60; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const response = await apiRequest<{
          task: { status: string; errorMessage?: string | null };
        }>(`/api/ai/tasks/${created.task.id}`);

        if (response.task.status === "succeeded") {
          const assets = await apiRequest<{ assets: UploadedAsset[] }>(
            `/api/ai/assets?taskId=${created.task.id}&kind=image&limit=1`,
          );
          const result = assets.assets[0] ?? null;
          if (!result) throw new Error("O provedor não retornou um ativo.");
          setUpscaleResult(result);
          setNotice("Upscale concluído. Abra como nova base ou baixe o arquivo.");
          return;
        }
        if (response.task.status === "failed" || response.task.status === "canceled") {
          throw new Error(response.task.errorMessage ?? "Upscale falhou no provedor.");
        }
      }
      throw new Error("Tempo limite excedido ao aguardar o upscale.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : err instanceof Error ? err.message : "Falha no upscale.");
    } finally {
      setBusy(null);
    }
  }

  async function handleUseUpscaleAsBase() {
    if (!upscaleResult) return;
    await handleSourceChange(upscaleResult);
    setNotice("Upscaled aberto como nova base. A sessão anterior permanece no histórico.");
  }

  const history = useMemo(() => [...operations].reverse(), [operations]);

  return (
    <div className="space-y-5">
      {error ? <Alert tone="error" title="Erro">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <Card>
          <CardHeader
            title="Canvas"
            description={
              source
                ? `${dimensions?.width ?? source.width ?? "?"}×${dimensions?.height ?? source.height ?? "?"} px · ${operations.length} operação(ões)`
                : "Envie uma imagem para começar"
            }
            action={
              source ? (
                <Button variant="secondary" size="sm" onClick={() => setCompare((value) => !value)}>
                  <ArrowLeftRight size={14} aria-hidden /> {compare ? "Só resultado" : "Antes/depois"}
                </Button>
              ) : null
            }
          />
          <CardBody className="space-y-4">
            {!source ? (
              <div className="mx-auto max-w-sm">
                <UploadField
                  id="editor-source"
                  field={IMAGE_FIELD}
                  value={null}
                  disabled={Boolean(busy)}
                  onChange={(asset) => void handleSourceChange(asset)}
                  onError={setError}
                />
              </div>
            ) : (
              <div className={cn("grid gap-3", compare ? "sm:grid-cols-2" : "grid-cols-1")}>
                {compare ? (
                  <figure className="space-y-1.5">
                    <figcaption className="text-[12px] font-medium text-muted">Antes</figcaption>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={source.url} alt="Imagem original" className="w-full rounded-[10px] border border-line" />
                  </figure>
                ) : null}
                <figure className="space-y-1.5">
                  {compare ? <figcaption className="text-[12px] font-medium text-muted">Depois</figcaption> : null}
                  <div className="relative grid min-h-40 place-items-center rounded-[10px] border border-line bg-surface-2 p-2">
                    {previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={previewUrl} alt="Resultado da edição" className="max-h-[560px] w-auto rounded-[6px]" />
                    ) : (
                      <Loader2 size={18} className="animate-spin text-muted" aria-hidden />
                    )}
                  </div>
                </figure>
              </div>
            )}

            {source ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => void handleSourceChange(null)} disabled={Boolean(busy)}>
                  Trocar imagem
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setOperations([]);
                    setSavedAsset(null);
                    if (imageRef.current) updatePreview(imageRef.current, []);
                  }}
                  disabled={operations.length === 0}
                >
                  <RotateCcw size={14} aria-hidden /> Limpar edições
                </Button>
              </div>
            ) : null}
          </CardBody>
          <CardFooter>
            <span className="text-[12px] text-muted">
              As operações são validadas no servidor e salvas no histórico da sessão.
            </span>
            <Button onClick={() => void handleSave()} loading={busy === "Salvando resultado…"} disabled={!source || Boolean(busy)}>
              <Save size={15} aria-hidden /> Salvar versão
            </Button>
          </CardFooter>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Operações" description="Aplicadas em ordem sobre a imagem atual." />
            <CardBody className="space-y-5">
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-[13px] font-medium">
                  <RotateCw size={14} aria-hidden /> Girar
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => rotate(270)} disabled={!source || Boolean(busy)}>
                    <RotateCcw size={14} aria-hidden /> -90°
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => rotate(90)} disabled={!source || Boolean(busy)}>
                    <RotateCw size={14} aria-hidden /> 90°
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => rotate(180)} disabled={!source || Boolean(busy)}>
                    180°
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-[13px] font-medium">
                  <FlipHorizontal2 size={14} aria-hidden /> Espelhar
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => pushOperation("flip", { axis: "horizontal" })}
                    disabled={!source || Boolean(busy)}
                  >
                    <FlipHorizontal2 size={14} aria-hidden /> Horizontal
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => pushOperation("flip", { axis: "vertical" })}
                    disabled={!source || Boolean(busy)}
                  >
                    <FlipVertical2 size={14} aria-hidden /> Vertical
                  </Button>
                </div>
              </div>

              <div className="space-y-2 border-t border-line pt-4">
                <p className="flex items-center gap-1.5 text-[13px] font-medium">
                  <Crop size={14} aria-hidden /> Cortar (%)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(["x", "y", "width", "height"] as const).map((key) => (
                    <label key={key} className="space-y-1 text-[12px] text-muted">
                      <span className="block capitalize">{key === "width" ? "largura" : key === "height" ? "altura" : key}</span>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={crop[key]}
                        onChange={(event) =>
                          setCrop((previous) => ({ ...previous, [key]: Number(event.target.value) }))
                        }
                      />
                    </label>
                  ))}
                </div>
                <Button variant="secondary" size="sm" onClick={applyCrop} disabled={!source || Boolean(busy)}>
                  Aplicar corte
                </Button>
              </div>

              <div className="space-y-2 border-t border-line pt-4">
                <p className="flex items-center gap-1.5 text-[13px] font-medium">
                  <Maximize2 size={14} aria-hidden /> Redimensionar (px)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1 text-[12px] text-muted">
                    <span className="block">largura</span>
                    <Input
                      type="number"
                      min={16}
                      max={8192}
                      value={resize.width}
                      onChange={(event) =>
                        setResize((previous) => ({ ...previous, width: Number(event.target.value) }))
                      }
                    />
                  </label>
                  <label className="space-y-1 text-[12px] text-muted">
                    <span className="block">altura</span>
                    <Input
                      type="number"
                      min={16}
                      max={8192}
                      value={resize.height}
                      onChange={(event) =>
                        setResize((previous) => ({ ...previous, height: Number(event.target.value) }))
                      }
                    />
                  </label>
                </div>
                <Button variant="secondary" size="sm" onClick={applyResize} disabled={!source || Boolean(busy)}>
                  Aplicar tamanho
                </Button>
              </div>

              <div className="space-y-2 border-t border-line pt-4">
                <p className="flex items-center gap-1.5 text-[13px] font-medium">
                  <SlidersHorizontal size={14} aria-hidden /> Ajustes
                </p>
                <div className="space-y-2">
                  {(
                    [
                      ["brightness", "Brilho", 0, 3, 0.05],
                      ["contrast", "Contraste", 0, 3, 0.05],
                      ["saturation", "Saturação", 0, 3, 0.05],
                      ["blur", "Desfoque", 0, 20, 0.5],
                      ["grayscale", "Cinza", 0, 1, 0.05],
                      ["sepia", "Sépia", 0, 1, 0.05],
                    ] as const
                  ).map(([key, label, min, max, step]) => (
                    <label key={key} className="flex items-center gap-2 text-[12px] text-muted">
                      <span className="w-20 shrink-0">{label}</span>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={adjust[key]}
                        onChange={(event) =>
                          setAdjust((previous) => ({ ...previous, [key]: Number(event.target.value) }))
                        }
                        className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-surface-2 accent-accent"
                      />
                      <span className="w-8 text-right tabular-nums">{adjust[key]}</span>
                    </label>
                  ))}
                </div>
                <Button variant="secondary" size="sm" onClick={applyAdjust} disabled={!source || Boolean(busy)}>
                  Aplicar ajustes
                </Button>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Histórico"
              description="Operações desta sessão, em ordem de aplicação."
              action={<Badge tone="neutral">{operations.length}</Badge>}
            />
            <CardBody className="space-y-2">
              {history.length === 0 ? (
                <p className="flex items-center gap-2 text-[13px] text-muted">
                  <History size={14} aria-hidden /> Nenhuma operação aplicada.
                </p>
              ) : (
                <ol className="space-y-1.5">
                  {history.map((op, index) => (
                    <li
                      key={op.id}
                      className="flex items-center justify-between gap-2 rounded-[8px] bg-surface-2 px-2.5 py-1.5 text-[12px]"
                    >
                      <span className="min-w-0 truncate">
                        <span className="mr-1.5 tabular-nums text-muted">
                          {operations.length - index}.
                        </span>
                        {labelFor(op)}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Remover ${labelFor(op)}`}
                        onClick={() => removeOperation(op.id)}
                        disabled={Boolean(busy)}
                      >
                        <Trash2 size={13} aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Upscale por IA" description="Aumenta a versão salva em 2× (custo em créditos)." />
            <CardBody className="space-y-3">
              <Button
                onClick={() => void handleUpscale()}
                loading={busy === "Executando upscale por IA…"}
                disabled={!savedAsset || Boolean(busy)}
              >
                <Sparkles size={15} aria-hidden /> Aplicar upscale 2×
              </Button>
              {!savedAsset ? (
                <p className="text-[12px] text-muted">Salve a versão atual para habilitar o upscale.</p>
              ) : null}
              {upscaleResult ? (
                <div className="space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={upscaleResult.url} alt="Resultado do upscale" className="w-full rounded-[8px] border border-line" />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => void handleUseUpscaleAsBase()}>
                      Abrir como nova base
                    </Button>
                    <a
                      href={upscaleResult.url}
                      download
                      className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium text-accent-hover hover:underline"
                    >
                      Baixar
                    </a>
                  </div>
                </div>
              ) : null}
            </CardBody>
            {savedAsset ? (
              <CardFooter>
                <a href={savedAsset.url} download className="text-[13px] font-medium text-accent-hover hover:underline">
                  Baixar versão salva
                </a>
              </CardFooter>
            ) : null}
          </Card>
        </div>
      </div>

      {busy && busy !== "Salvando resultado…" && busy !== "Executando upscale por IA…" ? (
        <p className="flex items-center gap-2 text-[13px] text-muted">
          <Loader2 size={15} className="animate-spin" aria-hidden /> {busy}
        </p>
      ) : null}
    </div>
  );
}

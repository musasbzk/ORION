"use client";

import { useState, useCallback, useEffect } from "react";
import { Image, Video, Sparkles, Loader2, AlertTriangle, ChevronDown, Download, Heart } from "lucide-react";
import { apiRequest, apiUpload, ClientApiError } from "@/lib/api-client";
import { estimateTaskCost } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Card, CardHeader, CardBody, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/cn";

type ModelOption = {
  id: string;
  modelId: string;
  name: string;
  provider: string;
  type: string;
  capabilities: string[];
  maxResolution?: string;
  maxDurationSeconds?: number;
  supportedAspectRatios?: string[];
  inputSchema: Record<string, unknown>;
};

type GenerationMode = "image" | "video";

function canGenerateFromPrompt(model: ModelOption): boolean {
  const required = model.inputSchema?.required;
  return !Array.isArray(required) || required.every((field) => field === "prompt");
}

const ASPECT_RATIOS = [
  { value: "1:1", label: "Quadrado (1:1)" },
  { value: "16:9", label: "Widescreen (16:9)" },
  { value: "9:16", label: "Vertical (9:16)" },
  { value: "4:3", label: "Padrão (4:3)" },
  { value: "3:4", label: "Retrato (3:4)" },
  { value: "21:9", label: "Cinema (21:9)" },
];

export function AIStudio() {
  const [mode, setMode] = useState<GenerationMode>("image");
  const [models, setModels] = useState<ModelOption[]>([]);
  const [loadingModels, setLoadingModels] = useState(true);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<ModelOption | null>(null);
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [numImages, setNumImages] = useState(1);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [uploadingReference, setUploadingReference] = useState(false);
  const [strength, setStrength] = useState(0.8);
  const [duration, setDuration] = useState("5");
  const [cfgScale, setCfgScale] = useState(0.5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimatedCredits, setEstimatedCredits] = useState<number | null>(null);
  const [results, setResults] = useState<Array<{ url: string; mimeType: string; width?: number; height?: number; id: string }>>([]);
  const [generationHistory, setGenerationHistory] = useState<Array<{ id: string; prompt: string; model: string; createdAt: string; assets: string[] }>>([]);

  // Carrega modelos disponíveis
  const loadModels = useCallback(async () => {
    setLoadingModels(true);
    setModelsError(null);
    try {
      const response = await apiRequest<{ models: ModelOption[] }>("/api/ai/models");
      setModels(response.models);
      // Seleciona o primeiro modelo compatível com o modo atual
      const generationType = mode === "image" ? "image_generate" : "video_generate";
      const compatible = response.models.find((m) =>
        m.type === generationType && canGenerateFromPrompt(m)
      ) ?? response.models.find((m) => m.type === generationType);
      setSelectedModel(compatible ?? null);
    } catch (e) {
      setModels([]);
      setSelectedModel(null);
      setModelsError(e instanceof Error ? e.message : "Não foi possível carregar os modelos.");
    } finally {
      setLoadingModels(false);
    }
  }, [mode]);

  // Estima custo
  const estimateCost = useCallback(async () => {
    if (!selectedModel) return;
    try {
      const response = await apiRequest<{ estimatedCredits: number }>("/api/ai/estimate", {
        method: "POST",
        body: JSON.stringify({
          provider: selectedModel.provider,
          model: selectedModel.modelId,
          operation: mode === "image" ? (referenceImage ? "edit" : "generate") : "video_generate",
          inputParams: buildInputParams(),
        }),
      });
      setEstimatedCredits(response.estimatedCredits);
    } catch (e) {
      setEstimatedCredits(null);
    }
  }, [selectedModel, mode, prompt, negativePrompt, aspectRatio, numImages, referenceImage, strength, duration, cfgScale]);

  const buildInputParams = () => {
    const params: Record<string, unknown> = {};
    if (prompt) params.prompt = prompt;
    if (negativePrompt) params.negativePrompt = negativePrompt;
    if (referenceImage) params.imageUrl = referenceImage;
    if (aspectRatio) params.aspectRatio = aspectRatio;
    if (numImages > 1) params.numImages = numImages;
    if (strength !== undefined) params.strength = strength;
    if (duration) params.duration = duration;
    if (cfgScale !== undefined) params.cfgScale = cfgScale;
    return params;
  };

  const handleGenerate = async () => {
    if (!selectedModel || !prompt.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const response = await apiRequest<{ task: { id: string; estimatedCredits: number } }>("/api/ai/tasks", {
        method: "POST",
        body: JSON.stringify({
          type: mode === "image" ? (referenceImage ? "image_edit" : "image_generate") : "video_generate",
          provider: selectedModel.provider,
          model: selectedModel.modelId,
          inputParams: buildInputParams(),
        }),
      });

      // Poll para resultado
      await pollTask(response.task.id);
    } catch (e) {
      if (e instanceof ClientApiError) {
        setError(e.message);
      } else {
        setError(e instanceof Error ? e.message : "Erro ao iniciar geração");
      }
    } finally {
      setLoading(false);
    }
  };

  const pollTask = async (taskId: string) => {
    const maxAttempts = 60;
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      try {
        const task = await apiRequest<{ task: { status: string; resultAssets?: Array<{ url: string; mimeType: string }>; errorCode?: string; errorMessage?: string } }>(`/api/ai/tasks/${taskId}`);
        if (task.task.status === "succeeded" && task.task.resultAssets) {
          const newResults = task.task.resultAssets.map((a, idx) => ({
            url: a.url,
            mimeType: a.mimeType,
            id: `${taskId}-${idx}`,
          }));
          setResults((prev) => [...newResults, ...prev].slice(0, 20));
          setGenerationHistory((prev) => [
            { id: taskId, prompt, model: selectedModel?.name ?? "", createdAt: new Date().toISOString(), assets: newResults.map((r) => r.url) },
            ...prev.slice(0, 19),
          ]);
          return;
        }
        if (task.task.status === "failed") {
          throw new Error(task.task.errorMessage ?? "Geração falhou");
        }
      } catch (e) {
        if (e instanceof ClientApiError && e.status !== 404) throw e;
        if (!(e instanceof ClientApiError)) throw e;
      }
    }
    throw new Error("Tempo limite excedido");
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Apenas imagens são permitidas");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Imagem deve ter no máximo 10MB");
      return;
    }

    // Upload real: o provedor precisa de uma URL acessível, não de um blob local.
    setUploadingReference(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("kind", "image");
      const response = await apiUpload<{ asset: { url: string } }>("/api/uploads", form);
      setReferenceImage(response.asset.url);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Falha ao enviar a imagem");
    } finally {
      setUploadingReference(false);
      e.target.value = "";
    }
  };

  const clearReference = () => {
    setReferenceImage(null);
  };

  useEffect(() => {
    void loadModels();
  }, [loadModels]);

  const compatibleModels = models.filter((m) =>
    m.type === (mode === "image" ? "image_generate" : "video_generate")
  );

  return (
    <div className="space-y-6">
      {/* Mode Toggle */}
      <div className="flex gap-1 rounded-[10px] border border-line bg-surface p-0.5">
        <button
          onClick={() => setMode("image")}
          className={cn(
            "px-3 py-1.5 rounded-[9px] text-[13px] font-medium transition-colors",
            mode === "image"
              ? "bg-accent-soft text-accent-hover dark:text-accent"
              : "text-muted hover:bg-surface-2 hover:text-ink"
          )}
        >
          <Image size={16} aria-hidden className="inline-block mr-1.5" />
          Imagem
        </button>
        <button
          onClick={() => setMode("video")}
          className={cn(
            "px-3 py-1.5 rounded-[9px] text-[13px] font-medium transition-colors",
            mode === "video"
              ? "bg-accent-soft text-accent-hover dark:text-accent"
              : "text-muted hover:bg-surface-2 hover:text-ink"
          )}
        >
          <Video size={16} aria-hidden className="inline-block mr-1.5" />
          Vídeo
        </button>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {modelsError && <Alert tone="error">{modelsError}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* Painel principal */}
        <div className="space-y-4">
          {/* Modelo */}
          <Card>
            <CardHeader title="Modelo" description="Selecione o modelo para esta geração" />
            <CardBody className="pt-2">
              <select
                value={selectedModel?.modelId ?? ""}
                onChange={(e) => {
                  const model = models.find((m) => m.modelId === e.target.value);
                  setSelectedModel(model ?? null);
                }}
                className="w-full"
                disabled={compatibleModels.length === 0}
              >
                <option value="">{loadingModels ? "Carregando modelos..." : "Nenhum modelo disponível"}</option>
                {compatibleModels.map((m) => (
                    <option key={m.modelId} value={m.modelId}>
                      {m.name} ({m.provider}) — {m.capabilities.join(", ")}
                    </option>
                  ))}
              </select>
              {selectedModel && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedModel.capabilities.map((c) => (
                    <Badge key={c} tone="neutral" className="text-[11px]">
                      {c.replace(/-/g, " ")}
                    </Badge>
                  ))}
                  {selectedModel.maxResolution && (
                    <Badge tone="neutral" className="text-[11px]">
                      Max: {selectedModel.maxResolution}
                    </Badge>
                  )}
                  {selectedModel.maxDurationSeconds && (
                    <Badge tone="neutral" className="text-[11px]">
                      Max: {selectedModel.maxDurationSeconds}s
                    </Badge>
                  )}
                </div>
              )}
            </CardBody>
          </Card>

          {/* Prompt */}
          <Card>
            <CardHeader title={mode === "image" ? "Prompt" : "Prompt do vídeo"} description="Descreva o que deseja gerar. Seja específico para melhores resultados." />
            <CardBody className="pt-2">
              <Field
                htmlFor="prompt"
                label={mode === "image" ? "O que deseja ver?" : "Descreva a cena do vídeo"}
                error={!prompt.trim() && loading ? "Prompt é obrigatório" : undefined}
              >
                <textarea
                  id="prompt"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={mode === "image"
                    ? "Ex: Um estúdio de design moderno, iluminação natural, estilo minimalista, 8k"
                    : "Ex: Câmera desliza suavemente sobre uma mesa de trabalho organizada, luz da manhã entrando pela janela"}
                  className="w-full min-h-[100px] rounded-[10px] border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 resize-y"
                  rows={4}
                />
              </Field>

              {mode === "image" && (
                <Field htmlFor="negativePrompt" label="Prompt negativo (opcional)" hint="O que NÃO deve aparecer na imagem">
                  <Input
                    id="negativePrompt"
                    value={negativePrompt}
                    onChange={(e) => setNegativePrompt(e.target.value)}
                    placeholder="blur, low quality, distorted, ugly, watermark, text"
                  />
                </Field>
              )}
            </CardBody>
          </Card>

          {/* Imagem de referência */}
          {selectedModel?.capabilities.includes("image-to-image") || selectedModel?.capabilities.includes("image-to-video") || selectedModel?.capabilities.includes("character-consistency") ? (
            <Card>
              <CardHeader title="Imagem de referência" description="Opcional. Use para image-to-image, image-to-video ou consistência de personagem." />
              <CardBody className="pt-2">
                {referenceImage ? (
                  <div className="relative aspect-video rounded-[10px] overflow-hidden border border-line">
                    <img src={referenceImage} alt="Referência" className="w-full h-full object-cover" />
                    <button
                      onClick={clearReference}
                      className="absolute top-2 right-2 p-1 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
                      aria-label="Remover imagem"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="sr-only"
                      id="ref-upload"
                    />
                    <label
                      htmlFor="ref-upload"
                      className="flex flex-col items-center justify-center aspect-video rounded-[10px] border-2 border-dashed border-line bg-surface-2/50 cursor-pointer transition-colors hover:border-accent/50 hover:bg-accent-soft/50"
                    >
                      <Image size={32} className="text-muted mb-2" aria-hidden />
                      <span className="text-[13px] text-muted">
                        {uploadingReference ? "Enviando imagem…" : "Clique ou arraste uma imagem"}
                      </span>
                      <span className="text-[11px] text-muted mt-1">PNG, JPG, WebP até 10MB</span>
                    </label>
                  </div>
                )}
                {selectedModel?.capabilities.includes("character-consistency") && referenceImage && (
                  <Field htmlFor="strength" label="Força da referência (LoRA)" className="mt-4">
                    <div className="flex items-center gap-3">
                      <input
                        id="strength"
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        value={strength}
                        onChange={(e) => setStrength(parseFloat(e.target.value))}
                        className="flex-1"
                      />
                      <span className="text-[13px] font-medium w-10 text-right">{Math.round(strength * 100)}%</span>
                    </div>
                  </Field>
                )}
              </CardBody>
            </Card>
          ) : null}

          {/* Parâmetros */}
          <Card>
            <CardHeader title="Parâmetros" />
            <CardBody className="pt-2 space-y-4">
              {mode === "image" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field htmlFor="aspectRatio" label="Proporção">
                      <select
                        id="aspectRatio"
                        value={aspectRatio}
                        onChange={(e) => setAspectRatio(e.target.value)}
                        className="w-full"
                      >
                        {ASPECT_RATIOS
                          .filter((a) => !selectedModel?.supportedAspectRatios?.length || selectedModel.supportedAspectRatios.includes(a.value))
                          .map((a) => (
                            <option key={a.value} value={a.value}>{a.label}</option>
                          ))}
                      </select>
                    </Field>
                    <Field htmlFor="numImages" label="Quantidade">
                      <input
                        id="numImages"
                        type="number"
                        min="1"
                        max={(selectedModel?.inputSchema?.properties as Record<string, { maximum?: number }>)?.num_images?.maximum ?? 4}
                        value={numImages}
                        onChange={(e) => setNumImages(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full"
                      />
                    </Field>
                  </div>
                </>
              )}

              {mode === "video" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field htmlFor="duration" label="Duração (segundos)">
                      <select
                        id="duration"
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        className="w-full"
                      >
                        {selectedModel?.modelId?.includes("kling") ? (
                          <>
                            <option value="5">5s</option>
                            <option value="10">10s</option>
                          </>
                        ) : (
                          <>
                            <option value="5">5s</option>
                            <option value="8">8s</option>
                          </>
                        )}
                      </select>
                    </Field>
                    <Field htmlFor="aspectRatio" label="Proporção">
                      <select
                        id="aspectRatio"
                        value={aspectRatio}
                        onChange={(e) => setAspectRatio(e.target.value)}
                        className="w-full"
                      >
                        {ASPECT_RATIOS
                          .filter((a) => !selectedModel?.supportedAspectRatios?.length || selectedModel.supportedAspectRatios.includes(a.value))
                          .map((a) => (
                            <option key={a.value} value={a.value}>{a.label}</option>
                          ))}
                      </select>
                    </Field>
                  </div>
                  <Field htmlFor="cfgScale" label="CFG Scale (aderência ao prompt)">
                    <div className="flex items-center gap-3">
                      <input
                        id="cfgScale"
                        type="range"
                        min="0"
                        max="10"
                        step="0.5"
                        value={cfgScale}
                        onChange={(e) => setCfgScale(parseFloat(e.target.value))}
                        className="flex-1"
                      />
                      <span className="text-[13px] font-medium w-10 text-right">{cfgScale}</span>
                    </div>
                  </Field>
                </>
              )}
            </CardBody>
          </Card>

          {/* Estimativa de custo + Botão gerar */}
          <Card className="border-accent/30 bg-accent-soft/20">
            <CardBody className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-[13px] text-muted">Custo estimado:</span>
                <span className="tnum text-[24px] font-semibold text-accent-hover dark:text-accent">
                  {estimatedCredits ?? "—"}
                </span>
                <span className="text-[13px] text-muted">créditos</span>
              </div>
              <Button
                onClick={handleGenerate}
                disabled={loading || !selectedModel || !prompt.trim()}
                size="lg"
                loading={loading}
                className="w-full sm:w-auto"
              >
                {mode === "image" ? "Gerar imagem" : "Gerar vídeo"}
              </Button>
            </CardBody>
          </Card>
        </div>

        {/* Painel lateral - Resultados */}
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Resultados"
              description={results.length === 0 ? "Suas gerações aparecerão aqui" : `${results.length} resultado(s)`}
              action={
                results.length > 0 ? (
                  <Badge tone="success">{results.length}</Badge>
                ) : null
              }
            />
            <CardBody className="pt-2">
              {results.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Sparkles size={48} className="text-muted/30 mb-3" aria-hidden />
                  <p className="text-[13px] text-muted">Nenhuma geração ainda</p>
                  <p className="text-[11px] text-muted mt-1">Configure os parâmetros e clique em gerar</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto">
                  {results.map((result) => (
                    <div key={result.id} className="relative group">
                      {result.mimeType.startsWith("video/") ? (
                        <video
                          src={result.url}
                          className="w-full aspect-video rounded-[10px] border border-line bg-surface-2"
                          controls
                          muted
                          loop
                        />
                      ) : (
                        <img
                          src={result.url}
                          alt="Resultado"
                          className="w-full aspect-video rounded-[10px] border border-line bg-surface-2 object-cover"
                        />
                      )}
                      <div className="absolute bottom-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <a
                          href={result.url}
                          download
                          className="p-1.5 rounded-[7px] bg-black/70 text-white hover:bg-black/90 transition-colors"
                          aria-label="Baixar"
                        >
                          <Download size={14} aria-hidden />
                        </a>
                        <button className="p-1.5 rounded-[7px] bg-black/70 text-white hover:bg-black/90 transition-colors" aria-label="Favoritar">
                          <Heart size={14} aria-hidden />
                        </button>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
                        <span>{result.mimeType.split("/")[0]}</span>
                        {result.width && result.height && <span>{result.width}×{result.height}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          {/* Histórico */}
          {generationHistory.length > 0 && (
            <Card>
              <CardHeader title="Histórico recente" />
              <CardBody className="pt-2">
                <ul className="divide-y divide-line">
                  {generationHistory.slice(0, 10).map((item) => (
                    <li key={item.id} className="py-2 first:pt-0 last:pb-0">
                      <p className="text-[12px] text-muted truncate">{item.prompt}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge tone="neutral" className="text-[10px]">{item.model}</Badge>
                        <span className="text-[11px] text-muted">{new Date(item.createdAt).toLocaleString("pt-BR")}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

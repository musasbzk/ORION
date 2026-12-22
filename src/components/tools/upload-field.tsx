"use client";

import { useRef, useState } from "react";
import { Upload, X, Loader2, FileWarning } from "lucide-react";
import { apiUpload, ClientApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { ToolField, UploadFieldKind } from "@/modules/tools/catalog";

export interface UploadedAsset {
  id: string;
  url: string;
  kind: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  fileSizeBytes: number | null;
}

const ACCEPT: Record<UploadFieldKind, string> = {
  image: "image/jpeg,image/png,image/webp,image/gif",
  video: "video/mp4,video/webm",
  audio: "audio/mpeg,audio/wav,audio/ogg,audio/mp4",
};

const KIND_LABEL: Record<UploadFieldKind, string> = {
  image: "imagem",
  video: "vídeo",
  audio: "áudio",
};

function probeDimensions(
  file: File,
  kind: UploadFieldKind,
): Promise<{ width: number | null; height: number | null; durationSeconds: number | null }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const done = (value: { width: number | null; height: number | null; durationSeconds: number | null }) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };

    if (kind === "image") {
      const image = new Image();
      image.onload = () => done({ width: image.naturalWidth, height: image.naturalHeight, durationSeconds: null });
      image.onerror = () => done({ width: null, height: null, durationSeconds: null });
      image.src = url;
      return;
    }

    const media = kind === "video" ? document.createElement("video") : document.createElement("audio");
    media.preload = "metadata";
    media.onloadedmetadata = () =>
      done({
        width: kind === "video" ? (media as HTMLVideoElement).videoWidth : null,
        height: kind === "video" ? (media as HTMLVideoElement).videoHeight : null,
        durationSeconds: Number.isFinite(media.duration) ? Math.ceil(media.duration) : null,
      });
    media.onerror = () => done({ width: null, height: null, durationSeconds: null });
    media.src = url;
  });
}

export interface UploadFieldProps {
  id: string;
  field: ToolField & { type: UploadFieldKind };
  value: UploadedAsset | null;
  onChange: (asset: UploadedAsset | null) => void;
  disabled?: boolean;
  onError?: (message: string) => void;
}

export function UploadField({ id, field, value, onChange, disabled, onError }: UploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const kind = field.type;
  const limitMb = field.maxSizeMb ?? (kind === "image" ? 10 : kind === "video" ? 50 : 25);

  function report(message: string) {
    setLocalError(message);
    onError?.(message);
  }

  async function handleFile(file: File) {
    setLocalError(null);

    if (file.size > limitMb * 1024 * 1024) {
      report(`O arquivo excede ${limitMb} MB.`);
      return;
    }

    setUploading(true);
    try {
      const dimensions = await probeDimensions(file, kind);

      const form = new FormData();
      form.append("file", file);
      form.append("kind", kind);
      form.append("origin", "upload");
      if (dimensions.width) form.append("width", String(dimensions.width));
      if (dimensions.height) form.append("height", String(dimensions.height));
      if (dimensions.durationSeconds) form.append("durationSeconds", String(dimensions.durationSeconds));

      const result = await apiUpload<{ asset: UploadedAsset }>("/api/uploads", form);
      onChange(result.asset);
    } catch (error) {
      report(
        error instanceof ClientApiError
          ? error.message
          : "Não foi possível enviar o arquivo.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const describedBy = [field.hint ? `${id}-hint` : null, localError ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ACCEPT[kind]}
        className="sr-only"
        disabled={disabled || uploading}
        aria-describedby={describedBy || undefined}
        aria-invalid={localError ? true : undefined}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />

      {value ? (
        <div className="flex items-center gap-3 rounded-[10px] border border-line bg-surface-2 p-2.5">
          <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-surface">
            {kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={value.url} alt="" className="size-full object-cover" />
            ) : kind === "video" ? (
              <video src={value.url} className="size-full object-cover" muted playsInline preload="metadata" />
            ) : (
              <audio src={value.url} controls className="w-40" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">
              {value.mimeType} · {value.width && value.height ? `${value.width}×${value.height}` : KIND_LABEL[kind]}
            </p>
            <p className="text-[12px] text-muted">
              {value.fileSizeBytes ? `${(value.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB` : "Enviado"}
              {value.durationSeconds ? ` · ${value.durationSeconds}s` : ""}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled || uploading}
            onClick={() => onChange(null)}
            aria-label="Remover arquivo"
          >
            <X size={15} aria-hidden />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || uploading}
          className={cn(
            "flex w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-dashed border-line bg-surface-2/60 px-4 py-6 text-[13px] text-muted transition-colors",
            "hover:border-accent hover:text-accent focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25",
            "disabled:cursor-not-allowed disabled:opacity-60",
            localError && "border-danger/50 text-danger",
          )}
        >
          {uploading ? (
            <>
              <Loader2 size={16} className="animate-spin" aria-hidden />
              Enviando…
            </>
          ) : (
            <>
              <Upload size={16} aria-hidden />
              Enviar {KIND_LABEL[kind]} (até {limitMb} MB)
            </>
          )}
        </button>
      )}

      {localError ? (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-[12px] text-danger">
          <FileWarning size={13} aria-hidden />
          {localError}
        </p>
      ) : field.hint ? (
        <p id={`${id}-hint`} className="text-[12px] text-muted">
          {field.hint}
        </p>
      ) : null}
    </div>
  );
}

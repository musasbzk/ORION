"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AudioLines,
  Copy,
  Film,
  Loader2,
  Maximize2,
  Mic,
  ShieldAlert,
  Video,
} from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import type { ToolDefinition } from "@/modules/tools/catalog";

interface CatalogEntry {
  definition: ToolDefinition;
  modelAvailable: boolean;
  available: boolean;
  unavailableReason?: string;
  verificationNote: string | null;
}

const ICONS = {
  video: Video,
  mic: Mic,
  "audio-lines": AudioLines,
  maximize: Maximize2,
  film: Film,
  copy: Copy,
} as const;

export function ToolsHub() {
  const [tools, setTools] = useState<CatalogEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void apiRequest<{ tools: CatalogEntry[] }>("/api/tools")
      .then((response) => {
        if (active) setTools(response.tools);
      })
      .catch(() => {
        if (active) setError("Não foi possível carregar as ferramentas.");
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return <Alert tone="error" title="Falha ao carregar">{error}</Alert>;
  }

  if (!tools) {
    return (
      <div className="flex items-center gap-2 py-10 text-[13px] text-muted">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Carregando ferramentas…
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {tools.map(({ definition, available, unavailableReason, verificationNote }) => {
        const Icon = ICONS[definition.icon] ?? Video;
        return (
          <Card key={definition.id} className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent-hover dark:text-accent">
                <Icon size={19} aria-hidden />
              </span>
              {available ? (
                <Badge tone="success">Disponível</Badge>
              ) : (
                <Badge tone="neutral">Indisponível</Badge>
              )}
            </div>

            <h2 className="mt-3 text-[16px] leading-6 font-semibold">{definition.title}</h2>
            <p className="mt-1 flex-1 text-[13px] leading-5 text-muted">{definition.summary}</p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <Badge tone="accent">{definition.pricing.note}</Badge>
              {verificationNote ? (
                <Badge tone="warning">
                  <ShieldAlert size={11} aria-hidden /> Não validado
                </Badge>
              ) : null}
            </div>

            {!available && unavailableReason ? (
              <p className="mt-3 rounded-[8px] bg-surface-2 px-2.5 py-2 text-[12px] leading-4 text-muted">
                {unavailableReason}
              </p>
            ) : null}

            <div className="mt-4">
              {available ? (
                <Link
                  href={definition.href}
                  className="inline-flex h-9 items-center justify-center rounded-[10px] bg-accent px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#1a1917]"
                >
                  Abrir ferramenta
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className="inline-flex h-9 cursor-not-allowed items-center justify-center rounded-[10px] border border-line px-3.5 text-[13px] font-medium text-muted opacity-70"
                >
                  Indisponível
                </span>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

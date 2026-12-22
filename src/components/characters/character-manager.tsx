"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Filter, MoreHorizontal, Edit, Trash2, Image as ImageIcon, Star, Copy } from "lucide-react";
import { apiRequest, ClientApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardBody, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Field } from "@/components/ui/field";
import { cn } from "@/lib/cn";

type Character = {
  id: string;
  name: string;
  type: "person" | "creature" | "object" | "style";
  description: string | null;
  status: "draft" | "active" | "archived";
  attributes: Record<string, unknown>;
  consistencyRecipes: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export function CharacterManager() {
  const router = useRouter();
  const [characters, setCharacters] = useState<Character[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    type: "person" as const,
    description: "",
  });

  async function fetchCharacters() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (typeFilter !== "all") params.set("type", typeFilter);
      params.set("limit", "50");

      const result = await apiRequest<{ characters: Character[]; total: number }>(
        `/api/characters?${params.toString()}`
      );
      setCharacters(result.characters);
    } catch (e) {
      if (e instanceof ClientApiError) setError(e.message);
      else setError("Erro ao carregar personagens");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);

    try {
      await apiRequest("/api/characters", {
        method: "POST",
        body: JSON.stringify(formData),
      });
      setShowCreateModal(false);
      setFormData({ name: "", type: "person", description: "" });
      fetchCharacters();
    } catch (e) {
      if (e instanceof ClientApiError) setCreateError(e.message);
      else setCreateError("Erro ao criar personagem");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Tem certeza que deseja excluir este personagem?")) return;

    try {
      await apiRequest(`/api/characters/${id}`, { method: "DELETE" });
      fetchCharacters();
    } catch (e) {
      if (e instanceof ClientApiError) setError(e.message);
      else setError("Erro ao excluir personagem");
    }
  }

  const filteredCharacters = characters.filter((c) => {
    const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.description?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || c.status === statusFilter;
    const matchesType = typeFilter === "all" || c.type === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  });

  const typeLabels: Record<string, string> = {
    person: "Pessoa",
    creature: "Criatura",
    object: "Objeto",
    style: "Estilo",
  };

  const statusLabels: Record<string, string> = {
    draft: "Rascunho",
    active: "Ativo",
    archived: "Arquivado",
  };

  const statusColors: Record<string, "neutral" | "accent" | "success" | "warning" | "danger"> = {
    draft: "neutral",
    active: "success",
    archived: "warning",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-8 font-semibold tracking-[-0.02em]">Gerenciador de Personagens</h1>
          <p className="mt-1 text-[13px] leading-5 text-muted">
            Crie e gerencie personagens consistentes para uso em todas as ferramentas.
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)} size="lg" icon={<Plus size={16} aria-hidden />}>
          Novo Personagem
        </Button>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {/* Filters */}
      <Card>
        <CardBody className="pt-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <Field htmlFor="search" label="Buscar" className="flex-1 min-w-[200px]">
              <Input
                id="search"
                placeholder="Buscar por nome ou descrição..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Field>
            <Field htmlFor="status-filter" label="Status" className="w-full sm:w-[160px]">
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full"
              >
                <option value="all">Todos</option>
                <option value="draft">Rascunho</option>
                <option value="active">Ativo</option>
                <option value="archived">Arquivado</option>
              </select>
            </Field>
            <Field htmlFor="type-filter" label="Tipo" className="w-full sm:w-[160px]">
              <select
                id="type-filter"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full"
              >
                <option value="all">Todos</option>
                <option value="person">Pessoa</option>
                <option value="creature">Criatura</option>
                <option value="object">Objeto</option>
                <option value="style">Estilo</option>
              </select>
            </Field>
          </div>
        </CardBody>
      </Card>

      {/* Characters Grid */}
      <Card>
        <CardBody className="pt-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-accent border-t-transparent" aria-hidden />
              <span className="ml-3 text-muted">Carregando...</span>
            </div>
          ) : filteredCharacters.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ImageIcon size={48} className="text-muted/30 mb-3" aria-hidden />
              <p className="text-[13px] text-muted">
                {search || statusFilter !== "all" || typeFilter !== "all"
                  ? "Nenhum personagem encontrado com esses filtros"
                  : "Nenhum personagem criado ainda"}
              </p>
              {(!search && statusFilter === "all" && typeFilter === "all") && (
                <Button onClick={() => setShowCreateModal(true)} className="mt-4" icon={<Plus size={14} aria-hidden />}>
                  Criar primeiro personagem
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredCharacters.map((character) => (
                <div
                  key={character.id}
                  className={cn(
                    "relative rounded-[14px] border border-line bg-surface p-4",
                    "transition-shadow hover:shadow-[var(--shadow-2)]",
                    character.status === "archived" && "opacity-60"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-[15px] font-medium truncate">{character.name}</h3>
                        <Badge tone={typeColors[character.type]} className="text-[10px]">
                          {typeLabels[character.type]}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[12px] text-muted line-clamp-2">
                        {character.description || "Sem descrição"}
                      </p>
                      <div className="mt-2 flex items-center gap-2 text-[11px] text-muted">
                        <Badge tone={statusColors[character.status]} className="text-[10px]">
                          {statusLabels[character.status]}
                        </Badge>
                        <span className="text-[11px]">
                          {new Date(character.updatedAt).toLocaleDateString("pt-BR")}
                        </span>
                      </div>
                    </div>
                    <div className="relative">
                      <button
                        className="p-1.5 rounded-[7px] text-muted hover:bg-surface-2 hover:text-ink transition-colors"
                        aria-label="Mais opções"
                      >
                        <MoreHorizontal size={16} aria-hidden />
                      </button>
                      {/* Dropdown menu would go here in a full implementation */}
                    </div>
                  </div>

                  <CardFooter className="pt-4 border-t border-line">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="flex-1"
                        onClick={() => router.push(`/studio/character/${character.id}`)}
                        icon={<ImageIcon size={14} aria-hidden />}
                      >
                        Abrir no Studio
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleDelete(character.id)}
                        icon={<Trash2 size={14} aria-hidden />}
                      >
                        Excluir
                      </Button>
                    </div>
                  </CardFooter>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Create Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowCreateModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-modal-title"
        >
          <div
            className="w-full max-w-md bg-surface rounded-[16px] border border-line shadow-[var(--shadow-3)]"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader
              title="Novo Personagem"
              description="Preencha os dados básicos do personagem"
              className="px-6 py-4 border-b border-line"
            />
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {createError && <Alert tone="error">{createError}</Alert>}

              <Field htmlFor="create-name" label="Nome" error={createError?.includes("nome") ? createError : undefined}>
                <Input
                  id="create-name"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Luna, Orion, Estilo Cyberpunk"
                />
              </Field>

              <Field htmlFor="create-type" label="Tipo">
                <select
                  id="create-type"
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                  className="w-full"
                >
                  <option value="person">Pessoa</option>
                  <option value="creature">Criatura</option>
                  <option value="object">Objeto</option>
                  <option value="style">Estilo</option>
                </select>
              </Field>

              <Field htmlFor="create-description" label="Descrição (opcional)">
                <textarea
                  id="create-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Descreva o personagem, estilo, características principais..."
                  className="w-full min-h-[80px] rounded-[10px] border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 resize-y"
                  rows={3}
                />
              </Field>

              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowCreateModal(false)}>
                  Cancelar
                </Button>
                <Button type="submit" loading={creating}>
                  Criar Personagem
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const typeColors: Record<string, "neutral" | "accent" | "success" | "warning" | "danger"> = {
  person: "accent",
  creature: "warning",
  object: "neutral",
  style: "success",
};

const statusColors: Record<string, "neutral" | "accent" | "success" | "warning" | "danger"> = {
  draft: "neutral",
  active: "success",
  archived: "warning",
};
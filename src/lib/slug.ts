import { randomBytes } from "node:crypto";

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** Slug único e legível: `minha-agencia-4f2a1c`. */
export function uniqueSlug(input: string): string {
  const base = slugify(input) || "workspace";
  const suffix = randomBytes(3).toString("hex");
  return `${base}-${suffix}`;
}

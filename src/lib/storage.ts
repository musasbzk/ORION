import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomBytes } from "node:crypto";
import { extname } from "node:path";
import { logger } from "@/lib/logger";

/** Cliente S3/R2. */
export function createS3Client() {
  const endpoint = process.env.S3_ENDPOINT;
  const region = process.env.S3_REGION ?? "auto";
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error("S3 não configurado: S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY são obrigatórios");
  }

  return new S3Client({
    endpoint,
    region,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    forcePathStyle: true, // necessário para R2 e MinIO
  });
}

/** Gera nome de arquivo único e seguro. */
export function generateStorageKey(
  organizationId: string,
  originalFilename: string,
  kind: "image" | "video" | "audio",
): string {
  const ext = extname(originalFilename).toLowerCase() || getDefaultExtension(kind);
  const random = randomBytes(8).toString("hex");
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `${organizationId}/${kind}/${date}/${random}${ext}`;
}

function getDefaultExtension(kind: "image" | "video" | "audio"): string {
  switch (kind) {
    case "image": return ".png";
    case "video": return ".mp4";
    case "audio": return ".wav";
  }
}

/** Valida MIME type real (não apenas extensão). */
export function validateMimeType(buffer: Buffer, expectedKind: "image" | "video" | "audio"): boolean {
  // Magic bytes para tipos comuns
  const signatures: Record<string, number[][]> = {
    image: [
      [0xff, 0xd8, 0xff], // JPEG
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], // PNG
      [0x47, 0x49, 0x46, 0x38], // GIF
      [0x52, 0x49, 0x46, 0x46], // WEBP (RIFF)
    ],
    video: [
      [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70], // MP4 (ftyp)
      [0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70], // MP4
    ],
    audio: [
      [0x52, 0x49, 0x46, 0x46], // WAV (RIFF)
      [0x49, 0x44, 0x33], // MP3
    ],
  };

  const expectedSignatures = signatures[expectedKind];
  if (!expectedSignatures) return false;

  return expectedSignatures.some((sig) =>
    sig.every((byte, i) => buffer[i] === byte),
  );
}

/** Valida tamanho do arquivo (limites definidos em `UPLOAD_LIMITS`). */
export function validateFileSize(size: number, kind: AssetKind): boolean {
  return size > 0 && size <= UPLOAD_LIMITS[kind];
}

/** Upload para S3/R2. */
export async function uploadToStorage(
  key: string,
  body: Buffer | Uint8Array | ReadableStream,
  contentType: string,
): Promise<void> {
  const client = createS3Client();
  const bucket = process.env.S3_BUCKET ?? "orion-assets";

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body as any,
      ContentType: contentType,
    }),
  );

  logger.info("storage.uploaded", { key, bucket, size: Buffer.isBuffer(body) ? body.length : "stream" });
}

/** Gera URL assinada para download. */
export async function getSignedDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
  const client = createS3Client();
  const bucket = process.env.S3_BUCKET ?? "orion-assets";

  const command = new GetObjectCommand({ Bucket: bucket, Key: key });
  return getSignedUrl(client, command, { expiresIn });
}

/** Deleta arquivo do storage. */
export async function deleteFromStorage(key: string): Promise<void> {
  const client = createS3Client();
  const bucket = process.env.S3_BUCKET ?? "orion-assets";

  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  logger.info("storage.deleted", { key });
}

/** Verifica se arquivo existe. */
export async function storageObjectExists(key: string): Promise<boolean> {
  try {
    const client = createS3Client();
    const bucket = process.env.S3_BUCKET ?? "orion-assets";
    await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: key }),
    );
    return true;
  } catch {
    return false;
  }
}

/* ============================================================
 * FASE 5 — Uploads de usuário (S3 quando configurado; disco local em dev)
 * ============================================================ */

export type AssetKind = "image" | "video" | "audio";

/**
 * Limites por tipo. O vídeo fica em 50 MB porque o upload multipart é
 * bufferizado em memória. Em produção, mídia grande deve ir direto ao S3
 * via URL pré-assinada (pendente — ver relatório da Fase 5).
 */
export const UPLOAD_LIMITS: Record<AssetKind, number> = {
  image: 10 * 1024 * 1024,
  video: 50 * 1024 * 1024,
  audio: 25 * 1024 * 1024,
};

export function isStorageConfigured(): boolean {
  return Boolean(process.env.S3_ENDPOINT && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
}

export function localUploadsRoot(): string {
  return process.env.UPLOAD_DIR?.trim() || ".data/uploads";
}

/**
 * Detecta o tipo real pelos magic bytes — nunca confia no `Content-Type`
 * nem na extensão enviada pelo cliente.
 */
export function detectFileType(buffer: Buffer, kind: AssetKind): { mimeType: string; ext: string } | null {
  const startsWith = (bytes: number[], offset = 0) =>
    bytes.every((byte, index) => buffer[offset + index] === byte);
  const ascii = (value: string, offset = 0) =>
    value.split("").every((char, index) => buffer[offset + index] === char.charCodeAt(0));

  const match = (): { mimeType: string; ext: string } | null => {
    if (startsWith([0xff, 0xd8, 0xff])) return { mimeType: "image/jpeg", ext: ".jpg" };
    if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mimeType: "image/png", ext: ".png" };
    if (ascii("GIF8")) return { mimeType: "image/gif", ext: ".gif" };
    if (ascii("RIFF") && ascii("WEBP", 8)) return { mimeType: "image/webp", ext: ".webp" };
    if (ascii("RIFF") && ascii("WAVE", 8)) return { mimeType: "audio/wav", ext: ".wav" };
    if (ascii("ID3") || startsWith([0xff, 0xfb])) return { mimeType: "audio/mpeg", ext: ".mp3" };
    if (ascii("OggS")) return { mimeType: "audio/ogg", ext: ".ogg" };
    if (startsWith([0x1a, 0x45, 0xdf, 0xa3])) return { mimeType: "video/webm", ext: ".webm" };
    if (ascii("ftyp", 4)) {
      return kind === "audio"
        ? { mimeType: "audio/mp4", ext: ".m4a" }
        : { mimeType: "video/mp4", ext: ".mp4" };
    }

    return null;
  };

  const detected = match();
  if (!detected) return null;

  // O tipo detectado TEM de pertencer à categoria declarada no upload.
  // Sem isso, um PNG poderia ser salvo como "áudio" e vice-versa.
  return detected.mimeType.startsWith(`${kind}/`) ? detected : null;
}

/** Rejeita chaves com traversal ou caracteres inesperados. */
export function assertSafeStorageKey(key: string): void {
  if (!key || key.length > 512) throw new Error("Chave de storage inválida");
  if (key.includes("..") || key.startsWith("/") || key.includes("\\")) {
    throw new Error("Chave de storage inválida");
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(key)) {
    throw new Error("Chave de storage inválida");
  }
}

function localPathFor(key: string): string {
  assertSafeStorageKey(key);
  return `${localUploadsRoot().replace(/\/$/, "")}/${key}`;
}

export interface SavedUpload {
  key: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

/** Salva um upload validado e devolve a chave + URL servida pela aplicação. */
export async function saveUpload(input: {
  organizationId: string;
  kind: AssetKind;
  buffer: Buffer;
  mimeType: string;
  ext: string;
}): Promise<SavedUpload> {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const random = randomBytes(10).toString("hex");
  const key = `${input.organizationId}/${input.kind}/${date}/${random}${input.ext}`;
  assertSafeStorageKey(key);

  if (isStorageConfigured()) {
    await uploadToStorage(key, input.buffer, input.mimeType);
    const publicBase = process.env.S3_PUBLIC_BASE_URL?.trim().replace(/\/$/, "");
    return {
      key,
      url: publicBase ? `${publicBase}/${key}` : `/api/files/${key}`,
      mimeType: input.mimeType,
      sizeBytes: input.buffer.length,
    };
  }

  const { mkdir, writeFile } = await import("node:fs/promises");
  const { dirname } = await import("node:path");
  const path = localPathFor(key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, input.buffer);

  logger.info("storage.local_saved", { key, size: input.buffer.length });

  return {
    key,
    url: `/api/files/${key}`,
    mimeType: input.mimeType,
    sizeBytes: input.buffer.length,
  };
}

/** Lê um upload do disco local (usado pela rota /api/files). */
export async function readLocalUpload(key: string): Promise<Buffer | null> {
  const { readFile } = await import("node:fs/promises");
  try {
    return await readFile(localPathFor(key));
  } catch {
    return null;
  }
}

export interface StoredObject {
  body: Buffer;
  contentType: string;
}

/** Lê um objeto do S3/R2 (usado pela rota /api/files quando S3 está configurado). */
export async function readStorageObject(key: string): Promise<StoredObject | null> {
  assertSafeStorageKey(key);
  try {
    const client = createS3Client();
    const bucket = process.env.S3_BUCKET ?? "orion-assets";
    const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!result.Body) return null;

    const bytes = await result.Body.transformToByteArray();
    return {
      body: Buffer.from(bytes),
      contentType: result.ContentType ?? "application/octet-stream",
    };
  } catch (error) {
    logger.warn("storage.read_failed", {
      key,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}
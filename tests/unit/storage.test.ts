import { describe, expect, it } from "vitest";
import {
  UPLOAD_LIMITS,
  assertSafeStorageKey,
  detectFileType,
  validateFileSize,
} from "@/lib/storage";

function bytes(...values: number[]): Buffer {
  return Buffer.from(values);
}

describe("detecção de tipo por magic bytes", () => {
  it("reconhece imagens suportadas", () => {
    expect(detectFileType(bytes(0xff, 0xd8, 0xff, 0xe0), "image")).toEqual({
      mimeType: "image/jpeg",
      ext: ".jpg",
    });
    expect(
      detectFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), "image"),
    ).toEqual({ mimeType: "image/png", ext: ".png" });
    expect(detectFileType(Buffer.from("GIF89a"), "image")).toEqual({
      mimeType: "image/gif",
      ext: ".gif",
    });

    const webp = Buffer.concat([Buffer.from("RIFF"), bytes(0, 0, 0, 0), Buffer.from("WEBPVP8 ")]);
    expect(detectFileType(webp, "image")).toEqual({ mimeType: "image/webp", ext: ".webp" });
  });

  it("reconhece áudio suportado", () => {
    const wav = Buffer.concat([Buffer.from("RIFF"), bytes(0, 0, 0, 0), Buffer.from("WAVE")]);
    expect(detectFileType(wav, "audio")).toEqual({ mimeType: "audio/wav", ext: ".wav" });

    expect(detectFileType(Buffer.from("ID3"), "audio")).toEqual({
      mimeType: "audio/mpeg",
      ext: ".mp3",
    });
    expect(detectFileType(bytes(0xff, 0xfb, 0x90), "audio")).toEqual({
      mimeType: "audio/mpeg",
      ext: ".mp3",
    });
    expect(detectFileType(Buffer.from("OggS"), "audio")).toEqual({
      mimeType: "audio/ogg",
      ext: ".ogg",
    });
  });

  it("distingue MP4 de áudio e vídeo pelo mesmo container", () => {
    const mp4 = Buffer.concat([bytes(0, 0, 0, 0x18), Buffer.from("ftypisom")]);
    expect(detectFileType(mp4, "video")).toEqual({ mimeType: "video/mp4", ext: ".mp4" });
    expect(detectFileType(mp4, "audio")).toEqual({ mimeType: "audio/mp4", ext: ".m4a" });
  });

  it("reconhece WebM", () => {
    expect(detectFileType(bytes(0x1a, 0x45, 0xdf, 0xa3), "video")).toEqual({
      mimeType: "video/webm",
      ext: ".webm",
    });
  });

  it("rejeita arquivos que não batem com o tipo esperado", () => {
    // PDF não é imagem, ainda que o cliente envie Content-Type: image/png.
    expect(detectFileType(Buffer.from("%PDF-1.7"), "image")).toBeNull();
    // PNG enviado como áudio também é rejeitado.
    expect(
      detectFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), "audio"),
    ).toBeNull();
    expect(detectFileType(Buffer.from(""), "image")).toBeNull();
  });
});

describe("limites de upload", () => {
  it("publica limites por tipo", () => {
    expect(UPLOAD_LIMITS.image).toBe(10 * 1024 * 1024);
    expect(UPLOAD_LIMITS.video).toBe(50 * 1024 * 1024);
    expect(UPLOAD_LIMITS.audio).toBe(25 * 1024 * 1024);
  });

  it("valida tamanho nas bordas", () => {
    expect(validateFileSize(0, "image")).toBe(false);
    expect(validateFileSize(1, "image")).toBe(true);
    expect(validateFileSize(UPLOAD_LIMITS.image, "image")).toBe(true);
    expect(validateFileSize(UPLOAD_LIMITS.image + 1, "image")).toBe(false);
    expect(validateFileSize(UPLOAD_LIMITS.video + 1, "video")).toBe(false);
  });
});

describe("segurança de chave de storage", () => {
  it("aceita chaves geradas pela aplicação", () => {
    expect(() =>
      assertSafeStorageKey("11111111-1111-1111-1111-111111111111/image/20260101/abc123.png"),
    ).not.toThrow();
  });

  it("rejeita traversal e caracteres suspeitos", () => {
    for (const key of [
      "../etc/passwd",
      "/etc/passwd",
      "org/../../segredo",
      "org\\image.png",
      "org/image com espaço.png",
      "",
      "a".repeat(600),
    ]) {
      expect(() => assertSafeStorageKey(key)).toThrow();
    }
  });
});

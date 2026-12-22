import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { logger } from "./logger";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface MailResult {
  delivered: boolean;
  driver: "file" | "smtp" | "none";
  reference?: string;
  error?: string;
}

/**
 * Entrega de e-mail da Fase 1.
 *
 * - `file` (padrão em desenvolvimento): grava o e-mail como JSON em `.data/mail/`.
 * - `smtp`: **não implementado** nesta fase (sem provedor contratado). A chamada
 *   retorna `delivered: false` com motivo explícito — nunca finge envio.
 *
 * A interface é a mesma que o transporte SMTP/SES usará na Fase 2.
 */
export async function sendMail(message: MailMessage): Promise<MailResult> {
  const driver = process.env.ORION_MAIL_DRIVER?.trim() || "file";

  if (driver === "none") {
    return { delivered: false, driver: "none", error: "Envio de e-mail desativado (ORION_MAIL_DRIVER=none)." };
  }

  if (driver === "smtp") {
    logger.warn("mail.smtp_not_implemented", { to: message.to });
    return {
      delivered: false,
      driver: "smtp",
      error: "Transporte SMTP ainda não implementado nesta fase. Configure ORION_MAIL_DRIVER=file em desenvolvimento.",
    };
  }

  const dir = process.env.ORION_MAIL_DIR?.trim() || ".data/mail";
  const id = `${Date.now()}-${randomUUID().slice(0, 8)}`;
  const file = join(dir, `${id}.json`);

  try {
    await mkdir(dir, { recursive: true });
    await writeFile(
      file,
      JSON.stringify({ ...message, sentAt: new Date().toISOString() }, null, 2),
      "utf8",
    );
    logger.info("mail.written", { to: message.to, file });
    return { delivered: true, driver: "file", reference: file };
  } catch (error) {
    const message_ = error instanceof Error ? error.message : String(error);
    logger.error("mail.write_failed", { to: message.to, error: message_ });
    return { delivered: false, driver: "file", error: message_ };
  }
}

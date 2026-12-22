import { APP_NAME } from "@/lib/config";
import type { MailMessage } from "@/lib/mailer";

export function verificationEmail(input: {
  to: string;
  name: string;
  url: string;
  expiresInHours: number;
}): MailMessage {
  const firstName = input.name.split(" ")[0] ?? input.name;
  return {
    to: input.to,
    subject: `Confirme seu e-mail no ${APP_NAME}`,
    text: [
      `Olá, ${firstName}.`,
      "",
      `Confirme seu e-mail para ativar sua conta no ${APP_NAME}:`,
      input.url,
      "",
      `Este link expira em ${input.expiresInHours} horas.`,
      "Se você não criou esta conta, ignore esta mensagem.",
    ].join("\n"),
  };
}

export function passwordResetEmail(input: {
  to: string;
  name: string;
  url: string;
  expiresInMinutes: number;
}): MailMessage {
  const firstName = input.name.split(" ")[0] ?? input.name;
  return {
    to: input.to,
    subject: `Redefinição de senha — ${APP_NAME}`,
    text: [
      `Olá, ${firstName}.`,
      "",
      "Recebemos um pedido para redefinir sua senha:",
      input.url,
      "",
      `O link expira em ${input.expiresInMinutes} minutos e só pode ser usado uma vez.`,
      "Se não foi você, ignore esta mensagem: sua senha continua a mesma.",
    ].join("\n"),
  };
}

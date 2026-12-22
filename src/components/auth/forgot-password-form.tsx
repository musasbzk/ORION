"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { apiRequest, ClientApiError, fieldError } from "@/lib/api-client";

interface ForgotResponse {
  ok: boolean;
  message: string;
  email?: { delivered: boolean; driver: string };
  devResetUrl?: string;
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<ClientApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ForgotResponse | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await apiRequest<ForgotResponse>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setResult(response);
    } catch (caught) {
      setError(caught instanceof ClientApiError ? caught : null);
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Pedido registrado">
          {result.message}
        </Alert>

        {result.email && !result.email.delivered ? (
          <Alert tone="info" title="Entrega de e-mail indisponível neste ambiente">
            O transporte de e-mail ainda não está conectado ({result.email.driver}). Nenhuma
            mensagem foi enviada de verdade.
          </Alert>
        ) : null}

        {result.devResetUrl ? (
          <a
            href={result.devResetUrl}
            className="inline-flex h-10 w-full items-center justify-center rounded-[10px] border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
          >
            Abrir link de redefinição (desenvolvimento)
          </a>
        ) : null}

        <p className="text-center text-[13px] text-muted">
          <Link href="/login" className="font-medium text-accent hover:underline">
            Voltar para o login
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-4" noValidate>
      {error ? (
        <Alert tone="error" title="Não foi possível enviar">
          {error.message}
        </Alert>
      ) : null}

      <Field
        htmlFor="email"
        label="E-mail da conta"
        error={fieldError(error, "email")}
        hint="Se o endereço estiver cadastrado, enviaremos um link válido por 60 minutos."
      >
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(fieldError(error, "email")) || undefined}
          placeholder="voce@empresa.com"
        />
      </Field>

      <Button type="submit" className="w-full" size="lg" loading={loading} icon={<Mail size={16} aria-hidden />}>
        Enviar link
      </Button>

      <p className="text-center text-[13px] text-muted">
        <Link href="/login" className="font-medium text-accent hover:underline">
          Voltar para o login
        </Link>
      </p>
    </form>
  );
}

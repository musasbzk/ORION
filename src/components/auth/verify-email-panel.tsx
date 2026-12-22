"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { apiRequest, ClientApiError, fieldError } from "@/lib/api-client";

type State =
  | { kind: "verifying" }
  | { kind: "verified"; email: string }
  | { kind: "verify-error"; message: string; retryable: boolean }
  | { kind: "idle" };

export function VerifyEmailPanel({ token, email }: { token?: string; email?: string }) {
  const [state, setState] = useState<State>(token ? { kind: "verifying" } : { kind: "idle" });
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;

    apiRequest<{ verified: boolean; email: string }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then((response) => setState({ kind: "verified", email: response.email }))
      .catch((caught: unknown) => {
        const apiError = caught instanceof ClientApiError ? caught : null;
        setState({
          kind: "verify-error",
          message: apiError?.message ?? "Não foi possível confirmar o e-mail.",
          retryable: apiError?.code === "EXPIRED_TOKEN" || apiError?.code === "INVALID_TOKEN",
        });
      });
  }, [token]);

  if (state.kind === "verifying") {
    return (
      <Alert tone="info" title="Confirmando seu e-mail">
        Validando o link. Isso leva um instante.
      </Alert>
    );
  }

  if (state.kind === "verified") {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="E-mail confirmado">
          A conta <strong>{state.email}</strong> está ativa.
        </Alert>
        <Link
          href="/login"
          className="inline-flex h-10 w-full items-center justify-center rounded-[10px] bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#1a1917]"
        >
          Entrar
        </Link>
      </div>
    );
  }

  if (state.kind === "verify-error") {
    return (
      <div className="space-y-4">
        <Alert tone="error" title="Link não confirmado">
          {state.message}
        </Alert>
        {state.retryable ? <ResendForm initialEmail={email ?? ""} /> : null}
        <p className="text-center text-[13px] text-muted">
          <Link href="/login" className="font-medium text-accent hover:underline">
            Voltar para o login
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Alert tone="info" title="Confirme seu e-mail">
        Abra o link enviado no cadastro para ativar a conta. Se ele expirou, peça um novo abaixo.
      </Alert>
      <ResendForm initialEmail={email ?? ""} />
      <p className="text-center text-[13px] text-muted">
        <Link href="/login" className="font-medium text-accent hover:underline">
          Voltar para o login
        </Link>
      </p>
    </div>
  );
}

function ResendForm({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ClientApiError | null>(null);
  const [result, setResult] = useState<{
    message: string;
    email?: { delivered: boolean; driver: string };
    devVerificationUrl?: string;
  } | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await apiRequest<{
        message: string;
        email?: { delivered: boolean; driver: string };
        devVerificationUrl?: string;
      }>("/api/auth/resend-verification", {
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
      <div className="space-y-3">
        <Alert tone="success">{result.message}</Alert>
        {result.email && !result.email.delivered ? (
          <Alert tone="info">
            Transporte de e-mail não conectado neste ambiente ({result.email.driver}). Nada foi
            enviado de verdade.
          </Alert>
        ) : null}
        {result.devVerificationUrl ? (
          <a
            href={result.devVerificationUrl}
            className="inline-flex h-10 w-full items-center justify-center rounded-[10px] border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
          >
            Abrir link de confirmação (desenvolvimento)
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-3" noValidate>
      {error ? <Alert tone="error">{error.message}</Alert> : null}
      <Field htmlFor="resend-email" label="E-mail" error={fieldError(error, "email")}>
        <Input
          id="resend-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </Field>
      <Button type="submit" variant="secondary" className="w-full" loading={loading} icon={<MailCheck size={16} aria-hidden />}>
        Reenviar confirmação
      </Button>
    </form>
  );
}

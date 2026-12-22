"use client";

import { useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { apiRequest, ClientApiError, fieldError } from "@/lib/api-client";

interface RegisterResponse {
  user: { email: string; name: string };
  organization: { name: string };
  email: { delivered: boolean; driver: string; error?: string };
  devVerificationUrl?: string;
}

export function RegisterForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ClientApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RegisterResponse | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await apiRequest<RegisterResponse>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          password,
          ...(organizationName.trim() ? { organizationName: organizationName.trim() } : {}),
        }),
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
        <Alert tone="success" title="Conta criada">
          Enviamos um link de confirmação para <strong>{result.user.email}</strong>. Confirme para
          ativar o acesso.
        </Alert>

        {!result.email.delivered ? (
          <Alert tone="info" title="Entrega de e-mail indisponível neste ambiente">
            O transporte de e-mail ainda não está conectado ({result.email.driver}). Nenhuma
            mensagem foi enviada de verdade.
            {result.devVerificationUrl ? " Use o link abaixo, gerado pelo ambiente de desenvolvimento." : ""}
          </Alert>
        ) : null}

        {result.devVerificationUrl ? (
          <a
            href={result.devVerificationUrl}
            className="inline-flex h-10 w-full items-center justify-center rounded-[10px] border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
          >
            Confirmar e-mail agora (desenvolvimento)
          </a>
        ) : null}

        <p className="text-center text-[13px] text-muted">
          Já confirmou?{" "}
          <Link
            href={`/login?email=${encodeURIComponent(result.user.email)}`}
            className="font-medium text-accent hover:underline"
          >
            Entrar
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-4" noValidate>
      {error ? (
        <Alert tone="error" title="Não foi possível criar a conta">
          {error.message}
        </Alert>
      ) : null}

      <Field htmlFor="name" label="Seu nome" error={fieldError(error, "name")}>
        <Input
          id="name"
          name="name"
          autoComplete="name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={Boolean(fieldError(error, "name")) || undefined}
          placeholder="Maria Silva"
        />
      </Field>

      <Field
        htmlFor="email"
        label="E-mail de trabalho"
        error={fieldError(error, "email")}
        hint="Usamos este endereço para confirmar a conta e recuperar a senha."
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

      <Field
        htmlFor="organizationName"
        label="Organização"
        hint="Opcional. Se ficar em branco, criamos um espaço com o seu nome."
        error={fieldError(error, "organizationName")}
      >
        <Input
          id="organizationName"
          name="organizationName"
          autoComplete="organization"
          value={organizationName}
          onChange={(event) => setOrganizationName(event.target.value)}
          aria-invalid={Boolean(fieldError(error, "organizationName")) || undefined}
          placeholder="Agência Sol"
        />
      </Field>

      <Field
        htmlFor="password"
        label="Senha"
        hint="Mínimo de 10 caracteres, com letras e números. Não use senhas de outros serviços."
        error={fieldError(error, "password")}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={Boolean(fieldError(error, "password")) || undefined}
          placeholder="••••••••••"
        />
      </Field>

      <Button
        type="submit"
        className="w-full"
        size="lg"
        loading={loading}
        icon={<UserPlus size={16} aria-hidden />}
      >
        Criar conta
      </Button>

      <p className="text-center text-[13px] text-muted">
        Já tem conta?{" "}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}

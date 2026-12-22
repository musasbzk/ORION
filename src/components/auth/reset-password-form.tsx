"use client";

import { useState } from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { apiRequest, ClientApiError, fieldError } from "@/lib/api-client";

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<ClientApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <Alert tone="error" title="Link incompleto">
        Este endereço não traz um token de redefinição.{" "}
        <Link href="/forgot-password" className="font-medium underline underline-offset-2">
          Pedir um novo link
        </Link>
        .
      </Alert>
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirmation) {
      setError(new ClientApiError(400, { error: { code: "VALIDATION_ERROR", message: "As senhas não coincidem." } }));
      return;
    }

    setLoading(true);
    try {
      await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
    } catch (caught) {
      setError(caught instanceof ClientApiError ? caught : null);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Senha atualizada">
          Todas as sessões antigas foram encerradas. Entre com a nova senha.
        </Alert>
        <Link
          href="/login"
          className="inline-flex h-10 w-full items-center justify-center rounded-[10px] bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#1a1917]"
        >
          Ir para o login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-4" noValidate>
      {error ? (
        <Alert tone="error" title="Não foi possível redefinir">
          {error.message}
          {error.code === "EXPIRED_TOKEN" || error.code === "INVALID_TOKEN" ? (
            <>
              {" "}
              <Link href="/forgot-password" className="font-medium underline underline-offset-2">
                Pedir um novo link
              </Link>
              .
            </>
          ) : null}
        </Alert>
      ) : null}

      <Field
        htmlFor="password"
        label="Nova senha"
        hint="Mínimo de 10 caracteres, com letras e números."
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
        />
      </Field>

      <Field htmlFor="confirmation" label="Repita a nova senha">
        <Input
          id="confirmation"
          name="confirmation"
          type="password"
          autoComplete="new-password"
          required
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      </Field>

      <Button
        type="submit"
        className="w-full"
        size="lg"
        loading={loading}
        icon={<KeyRound size={16} aria-hidden />}
      >
        Definir nova senha
      </Button>
    </form>
  );
}

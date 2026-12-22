"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { apiRequest, ClientApiError, fieldError } from "@/lib/api-client";

export function LoginForm({ nextEmail }: { nextEmail?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(nextEmail ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<ClientApiError | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      router.replace("/dashboard");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ClientApiError ? caught : null);
      setLoading(false);
    }
  }

  const needsVerification = error?.code === "EMAIL_NOT_VERIFIED";

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-4" noValidate>
      {error ? (
        <Alert tone="error" title="Não foi possível entrar">
          {error.message}
          {needsVerification ? (
            <>
              {" "}
              <Link
                className="font-medium underline underline-offset-2"
                href={`/verify-email?email=${encodeURIComponent(email)}`}
              >
                Reenviar confirmação
              </Link>
              .
            </>
          ) : null}
        </Alert>
      ) : null}

      <Field htmlFor="email" label="E-mail" error={fieldError(error, "email")}>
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

      <Field htmlFor="password" label="Senha" error={fieldError(error, "password")}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={Boolean(fieldError(error, "password")) || undefined}
          placeholder="Sua senha"
        />
      </Field>

      <div className="flex items-center justify-between">
        <Link
          href="/forgot-password"
          className="text-[13px] text-muted underline-offset-2 hover:text-ink hover:underline"
        >
          Esqueci minha senha
        </Link>
      </div>

      <Button type="submit" className="w-full" size="lg" loading={loading} icon={<LogIn size={16} aria-hidden />}>
        Entrar
      </Button>

      <p className="text-center text-[13px] text-muted">
        Ainda não tem conta?{" "}
        <Link href="/register" className="font-medium text-accent hover:underline">
          Criar conta
        </Link>
      </p>
    </form>
  );
}

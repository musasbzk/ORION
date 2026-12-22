"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { apiRequest, ClientApiError, fieldError } from "@/lib/api-client";

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<ClientApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (newPassword !== confirmation) {
      setError(
        new ClientApiError(400, {
          error: { code: "VALIDATION_ERROR", message: "A confirmação não corresponde à nova senha." },
        }),
      );
      return;
    }

    setLoading(true);
    try {
      const response = await apiRequest<{ message: string }>("/api/account/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setNotice(response.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
    } catch (caught) {
      setError(caught instanceof ClientApiError ? caught : null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-4" noValidate>
      {error ? (
        <Alert tone="error" title="Não foi possível alterar">
          {error.message}
        </Alert>
      ) : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <Field htmlFor="current-password" label="Senha atual" error={fieldError(error, "currentPassword")}>
        <Input
          id="current-password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          htmlFor="new-password"
          label="Nova senha"
          hint="10+ caracteres, letras e números."
          error={fieldError(error, "newPassword")}
        >
          <Input
            id="new-password"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
        </Field>

        <Field htmlFor="confirm-password" label="Repita a nova senha">
          <Input
            id="confirm-password"
            name="confirmation"
            type="password"
            autoComplete="new-password"
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </Field>
      </div>

      <div className="flex justify-end">
        <Button type="submit" loading={loading} icon={<KeyRound size={15} aria-hidden />}>
          Alterar senha
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { apiRequest, ClientApiError, fieldError } from "@/lib/api-client";

export function ProfileForm({ defaultName, email }: { defaultName: string; email: string }) {
  const router = useRouter();
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState<ClientApiError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const dirty = name.trim() !== defaultName.trim() && name.trim().length > 0;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      await apiRequest("/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({ name }),
      });
      setNotice("Nome atualizado.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ClientApiError ? caught : null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-4" noValidate>
      {error ? <Alert tone="error">{error.message}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <Field htmlFor="profile-name" label="Nome" error={fieldError(error, "name")}>
        <Input
          id="profile-name"
          name="name"
          autoComplete="name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={Boolean(fieldError(error, "name")) || undefined}
        />
      </Field>

      <Field
        htmlFor="profile-email"
        label="E-mail"
        hint="A troca de e-mail exige confirmação dupla e entra na Fase 2."
      >
        <Input id="profile-email" name="email" type="email" value={email} readOnly disabled />
      </Field>

      <div className="flex justify-end">
        <Button type="submit" loading={loading} disabled={!dirty} icon={<Save size={15} aria-hidden />}>
          Salvar alterações
        </Button>
      </div>
    </form>
  );
}

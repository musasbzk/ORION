import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { redirectIfAuthenticated } from "@/modules/auth/page-guard";

export const metadata: Metadata = { title: "Recuperar senha" };
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  await redirectIfAuthenticated();

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[26px] leading-8 font-semibold tracking-[-0.02em]">Recuperar senha</h1>
        <p className="text-[13px] leading-5 text-muted">
          Informe o e-mail da conta para receber um link de redefinição.
        </p>
      </div>

      <ForgotPasswordForm />
    </div>
  );
}
